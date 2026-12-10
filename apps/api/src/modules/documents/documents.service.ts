import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../platform/prisma/prisma.service";
import { StorageService } from "../../platform/storage/storage.service";
import { AuditService } from "../../platform/audit/audit.service";
import { QueueService, QUEUES } from "../../platform/queue/queue.service";
import type { Prisma } from "@kka/database";
import { DocumentAccessService } from "../marks/document-access.service";
import type { RequestUser } from "../../platform/auth/auth.types";
import { roleContext } from "../../platform/auth/role-context";

import type { AssignedDocumentReview, DocumentReviewDecision, DocumentReviewer } from "@kka/contracts";

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly queues: QueueService,
    private readonly access: DocumentAccessService
  ) {}

  list(firmId: string, matterId?: string, q?: string, documentId?: string) {
    return this.prisma.client.document.findMany({
      where: {
        ...(documentId ? { id: documentId } : {}),
        matter: { firmId, ...(matterId ? { id: matterId } : {}) },
        ...(q ? {
          OR: [
            { title: { contains: q, mode: "insensitive" } },
            { documentType: { contains: q, mode: "insensitive" } },
            { category: { contains: q, mode: "insensitive" } }
          ]
        } : {})
      },
      include: {
        versions: { orderBy: { versionNumber: "desc" }, include: { reviews: { orderBy: { requestedAt: "desc" } } } },
        currentVersion: true
      },
      orderBy: { updatedAt: "desc" },
      take: 1000
    });
  }

  async createMetadata(
    firmId: string,
    actorId: string,
    input: {
      matterId: string;
      title: string;
      category: string;
      documentType: string;
      confidentialityLevel: "STANDARD" | "RESTRICTED" | "PARTNER_ONLY" | "SEALED";
    }
  ) {
    const matter = await this.prisma.client.matter.findFirst({ where: { id: input.matterId, firmId } });
    if (!matter) throw new BadRequestException("Matter not found");
    const doc = await this.prisma.client.document.create({
      data: { ...input, ownerUserId: actorId }
    });
    await this.audit.record({
      firmId, actorUserId: actorId, action: "document.created",
      entityType: "document", entityId: doc.id, matterId: doc.matterId,
      metadata: { title: doc.title, documentType: doc.documentType }
    });
    return doc;
  }

  async uploadVersion(
    firmId: string,
    actorId: string,
    documentId: string,
    file: { filename: string; mimetype: string; buffer: Buffer },
    changeSummary?: string
  ) {
    const document = await this.prisma.client.document.findFirst({
      where: { id: documentId, matter: { firmId } },
      include: { versions: { orderBy: { versionNumber: "desc" }, take: 1 } }
    });
    if (!document) throw new NotFoundException("Document not found");

    const stored = await this.storage.putDocument({
      filename: file.filename,
      mimeType: file.mimetype,
      buffer: file.buffer
    });


    const version = await this.prisma.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${documentId}))`;
      const latest = await tx.documentVersion.findFirst({where:{documentId},orderBy:{versionNumber:'desc'}});
      const versionNumber = (latest?.versionNumber ?? 0) + 1;
      const created = await tx.documentVersion.create({
        data: {
          documentId,
          versionNumber,
          storageDriver: stored.driver,
          storagePath: stored.path,
          originalFilename: stored.originalFilename,
          mimeType: stored.mimeType,
          fileSizeBytes: BigInt(stored.sizeBytes),
          checksumSha256: stored.checksumSha256,
          uploadedById: actorId,
          status: "DRAFT",
          changeSummary
        }
      });
      await tx.document.update({
        where: { id: documentId },
        data: { currentVersionId: created.id, updatedAt: new Date() }
      });
      return created;
    });

    await this.audit.record({
      firmId, actorUserId: actorId, action: "document.version_uploaded",
      entityType: "document_version", entityId: version.id, matterId: document.matterId,
      metadata: {
        documentId, versionNumber: version.versionNumber, filename: stored.originalFilename,
        sizeBytes: stored.sizeBytes, checksumSha256: stored.checksumSha256
      }
    });
    await this.queues.add(QUEUES.documents, "document.inspect", { versionId: version.id });
    return version;
  }

  async getVersionForDownload(firmId: string, versionId: string) {
    const version = await this.prisma.client.documentVersion.findFirst({
      where: { id: versionId, document: { matter: { firmId } } },
      include: { document: true }
    });
    if (!version) throw new NotFoundException("Document version not found");
    return version;
  }

  async openAuthorizedVersionForDownload(firmId: string, actorId: string, version: { id: string; documentId: string; storagePath: string; document: { matterId: string } }) {
    const stream = await this.storage.openDocument(version.storagePath);
    await this.audit.record({
      firmId,
      actorUserId: actorId,
      action: "document.downloaded",
      entityType: "document_version",
      entityId: version.id,
      matterId: version.document.matterId,
      metadata: { documentId: version.documentId }
    });
    return stream;
  }

  private async reviewVersion(firmId: string, documentId: string, versionId: string | undefined, db: Prisma.TransactionClient) {
    const document = await db.document.findFirst({
      where: { id: documentId, matter: { firmId } },
      select: { id: true, matterId: true, currentVersionId: true },
    });
    if (!document) throw new NotFoundException("Document not found");
    const id = versionId ?? document.currentVersionId;
    if (!id) throw new BadRequestException("Document has no version to review");
    const version = await db.documentVersion.findFirst({ where: { id, documentId } });
    if (!version) throw new NotFoundException("Document version not found");
    return { document, version };
  }

  private async eligibleReviewers(
    user: RequestUser, documentId: string, uploaderId: string, db: Prisma.TransactionClient, reviewerId?: string,
  ) {
    const candidates = await db.user.findMany({
      where: {
        firmId: user.firmId, status: "ACTIVE",
        id: { ...(reviewerId ? { equals: reviewerId } : {}), notIn: [user.id, uploaderId] },
        roles: { some: { role: {
          firmId: user.firmId, active: true,
          permissions: { some: { permission: { key: "document.approve" } } },
        } } },
      },
      select: {
        id: true, firmId: true, fullName: true, email: true, homeBranchId: true,
        roles: { include: { role: { include: { permissions: { include: { permission: true } } } } } },
      },
      orderBy: [{ fullName: "asc" }, { id: "asc" }],
    });
    const eligible: DocumentReviewer[] = [];
    for (const { roles, ...candidate } of candidates) {
      const reviewer = { ...candidate, ...roleContext(user.firmId, roles) };
      if (!reviewer.permissions.includes("document.view")) continue;
      try {
        await this.access.document(reviewer, documentId);
        eligible.push({ id: reviewer.id, fullName: reviewer.fullName });
      } catch (error) {
        if (!(error instanceof ForbiddenException || error instanceof NotFoundException)) throw error;
      }
    }
    return eligible;
  }

  async assignedReviews(user: RequestUser): Promise<AssignedDocumentReview[]> {
    const assigned = await this.prisma.client.documentReview.findMany({
      where: {
        reviewerId: user.id, decidedAt: null,
        version: { status: "IN_REVIEW", document: { matter: { firmId: user.firmId } } },
      },
      select: {
        id: true, versionId: true,
        version: { select: { versionNumber: true, document: {
          select: { id: true, title: true, matter: { select: { internalReference: true } } },
        } } },
      },
      orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
    });
    const visible: AssignedDocumentReview[] = [];
    for (const review of assigned) {
      const { document, versionNumber } = review.version;
      try {
        await this.access.document(user, document.id);
        visible.push({
          id: review.id, documentId: document.id, versionId: review.versionId, versionNumber,
          title: document.title, matterReference: document.matter.internalReference,
        });
      } catch (error) {
        if (!(error instanceof ForbiddenException || error instanceof NotFoundException)) throw error;
      }
    }
    return visible;
  }

  async listReviewers(user: RequestUser, documentId: string, versionId: string) {
    const db = this.prisma.client;
    const { version } = await this.reviewVersion(user.firmId, documentId, versionId, db);
    if (version.status !== "DRAFT") return [];
    return this.eligibleReviewers(user, documentId, version.uploadedById, db);
  }

  async submitForReview(
    user: RequestUser, documentId: string, reviewerId: string, versionId?: string, comment?: string,
  ) {
    return this.prisma.client.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${documentId}))`;
      const { document, version } = await this.reviewVersion(user.firmId, documentId, versionId, tx);
      if (version.status !== "DRAFT") throw new ConflictException("Only a draft version can be submitted for review");
      if (!(await this.eligibleReviewers(user, documentId, version.uploadedById, tx, reviewerId)).length) {
        throw new BadRequestException("Select an active reviewer with access to this document and permission to approve it");
      }
      await tx.documentVersion.update({ where: { id: version.id }, data: { status: "IN_REVIEW" } });
      const review = await tx.documentReview.create({ data: { versionId: version.id, reviewerId, comment } });
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action: "document.review_requested",
        entityType: "document", entityId: documentId, matterId: document.matterId,
        metadata: { versionId: version.id, reviewId: review.id, reviewerId },
      }, tx);
      if (versionId) return review;
      // Preserve the legacy current-version response without revealing private storage paths.
      const updated = await tx.document.findUniqueOrThrow({
        where: { id: documentId }, include: { currentVersion: true, versions: true },
      });
      const { versions, currentVersion, ...metadata } = updated;
      return {
        ...metadata,
        versions: versions.map(({ storagePath, ...saved }) => saved),
        currentVersion: currentVersion && (({ storagePath, ...saved }) => saved)(currentVersion),
      };
    });
  }

  async decideReview(
    user: RequestUser, documentId: string, decision: DocumentReviewDecision, versionId?: string, reviewId?: string, comment?: string,
  ) {
    return this.prisma.client.$transaction(async tx => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${documentId}))`;
      const { document, version } = await this.reviewVersion(user.firmId, documentId, versionId, tx);
      const matching = await tx.documentReview.findMany({
        where: {
          ...(reviewId ? { id: reviewId, versionId: version.id } : { version: { documentId }, decidedAt: null }),
          reviewerId: user.id,
        },
        take: 2,
      });
      const [review] = matching;
      if (!review) throw new NotFoundException("Review assignment not found");
      if (matching.length !== 1 || review.versionId !== version.id || review.decidedAt || version.status !== "IN_REVIEW") {
        throw new ConflictException("This review assignment has changed. Refresh to check its current status");
      }
      if (version.uploadedById === user.id) throw new ForbiddenException("The uploader cannot decide this review");
      const status = decision === "APPROVED" ? "APPROVED" : "REJECTED";
      const decidedAt = new Date();
      await tx.documentReview.update({ where: { id: review.id }, data: { decision, comment, decidedAt } });
      await tx.documentVersion.update({
        where: { id: version.id },
        data: { status, reviewedById: user.id, reviewedAt: decidedAt, reviewComment: comment },
      });
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action: `document.review_${decision.toLowerCase()}`,
        entityType: "document", entityId: documentId, matterId: document.matterId,
        metadata: { versionId: version.id, reviewId: review.id },
      }, tx);
      return { ok: true, status };
    });
  }

  async markFiled(firmId: string, actorId: string, documentId: string, filingRef: string) {
    const document = await this.prisma.client.document.findFirst({
      where: { id: documentId, matter: { firmId } },
      include: { currentVersion: true }
    });
    if (!document?.currentVersion) throw new BadRequestException("Document has no current version");
    if (!["APPROVED", "SIGNED", "FILED"].includes(document.currentVersion.status)) {
      throw new BadRequestException("Only approved or signed document versions can be marked filed");
    }
    const version = await this.prisma.client.documentVersion.update({
      where: { id: document.currentVersion.id },
      data: { status: "FILED", courtFilingRef: filingRef, courtFiledAt: new Date() }
    });
    await this.audit.record({
      firmId, actorUserId: actorId, action: "document.filed",
      entityType: "document", entityId: documentId, matterId: document.matterId,
      metadata: { versionId: version.id, filingRef }
    });
    return version;
  }
}
