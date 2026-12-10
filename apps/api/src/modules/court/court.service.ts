import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma } from "@kka/database";
import { PrismaService } from "../../platform/prisma/prisma.service";
import { AuditService } from "../../platform/audit/audit.service";
import { RecordAccessService } from "../../platform/auth/record-access.service";
import type { RequestUser } from "../../platform/auth/auth.types";
import { DocumentAccessService } from "../marks/document-access.service";

@Injectable()
export class CourtService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly access: RecordAccessService,
    private readonly documentAccess: DocumentAccessService
  ) {}

  private async assertMatter(user: RequestUser, matterId: string) {
    if (!(await this.access.canViewMatter(user, matterId))) throw new NotFoundException("Court record not found");
  }

  private async assertMatterDocument(user: RequestUser, matterId: string, documentId?: string, versionId?: string, allowedStatuses?: string[]) {
    if (!documentId) {
      if (versionId) throw new BadRequestException("A document version requires its document");
      return null;
    }
    if (!user.permissions.includes("document.view")) throw new ForbiddenException("Document access is required to attach court evidence");
    const document = await this.documentAccess.document(user, documentId);
    if (document.matterId !== matterId) throw new BadRequestException("Document does not belong to this matter");
    if (!versionId) throw new BadRequestException("A document version is required");
    const version = await this.prisma.client.documentVersion.findFirst({ where: { id: versionId, documentId }, select: { id: true, status: true } });
    if (!version) throw new BadRequestException("Document version does not belong to the selected document");
    if (allowedStatuses && !allowedStatuses.includes(version.status)) throw new BadRequestException("The selected document version must be approved or signed before filing");
    return version;
  }

  private async filingFor(user: RequestUser, id: string) {
    const filing = await this.prisma.client.courtFilingPackage.findFirst({ where: { id } });
    if (!filing) throw new NotFoundException("Filing package not found");
    await this.assertMatter(user, filing.matterId);
    return filing;
  }

  private async serviceFor(user: RequestUser, id: string) {
    const record = await this.prisma.client.serviceRecord.findUnique({ where: { id } });
    if (!record) throw new NotFoundException("Service record not found");
    await this.assertMatter(user, record.matterId);
    return record;
  }

  private saveFiling(
    user: RequestUser,
    filing: { id: string; matterId: string; status: string; updatedAt: Date },
    data: Prisma.CourtFilingPackageUncheckedUpdateManyInput,
    action: string,
    metadata: Prisma.InputJsonObject
  ) {
    return this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.courtFilingPackage.updateMany({
        where: { id: filing.id, status: filing.status, updatedAt: filing.updatedAt }, data
      });
      if (count !== 1) throw new ConflictException("Filing package changed. Reload and review its current state.");
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action, entityType: "court_filing_package",
        entityId: filing.id, matterId: filing.matterId, metadata
      }, tx);
      return tx.courtFilingPackage.findUniqueOrThrow({ where: { id: filing.id } });
    });
  }

  async dashboard(user: RequestUser, from?: Date, to?: Date) {
    const rangeFrom = from ?? new Date();
    const rangeTo = to ?? new Date(Date.now() + 30 * 86400_000);
    const matterIds = (await this.prisma.client.matter.findMany({ where: await this.access.matterWhere(user), select: { id: true } })).map((m) => m.id);
    const [events, filings, service] = await Promise.all([
      this.prisma.client.calendarEvent.findMany({ where: { firmId: user.firmId, eventType: "COURT", startAt: { gte: rangeFrom, lte: rangeTo }, OR: [{ matterId: null }, { matterId: { in: matterIds } }] }, include: { matter: { select: { id: true, internalReference: true, title: true } } }, orderBy: { startAt: "asc" } }),
      this.prisma.client.courtFilingPackage.findMany({ where: { matterId: { in: matterIds }, status: { notIn: ["ACCEPTED", "REJECTED"] } }, orderBy: { updatedAt: "asc" } }),
      this.prisma.client.serviceRecord.findMany({ where: { matterId: { in: matterIds }, status: { notIn: ["FILED", "SERVED"] } }, orderBy: { dueDate: "asc" }, take: 250 })
    ]);
    return { events, filings, service };
  }

  async listFilings(user: RequestUser, matterId?: string) {
    const matterIds = (await this.prisma.client.matter.findMany({ where: await this.access.matterWhere(user), select: { id: true } })).map((matter) => matter.id);
    const scopedMatterIds = matterId ? matterIds.filter((id) => id === matterId) : matterIds;
    return this.prisma.client.courtFilingPackage.findMany({
      where: { matterId: { in: scopedMatterIds } },
      orderBy: { updatedAt: "desc" }
    });
  }

  async listServiceRecords(user: RequestUser, matterId?: string) {
    const matterIds = (await this.prisma.client.matter.findMany({ where: await this.access.matterWhere(user), select: { id: true } })).map((matter) => matter.id);
    const scopedMatterIds = matterId ? matterIds.filter((id) => id === matterId) : matterIds;
    return this.prisma.client.serviceRecord.findMany({
      where: { matterId: { in: scopedMatterIds } },
      include: { attempts: { orderBy: { attemptNo: "asc" } } },
      orderBy: [{ dueDate: "asc" }, { updatedAt: "desc" }]
    });
  }

  async proceedings(user: RequestUser, matterId?: string) {
    const matterScope = await this.access.matterWhere(user);
    return this.prisma.client.courtProceeding.findMany({ where: { matter: matterId ? { id: matterId, ...matterScope } : matterScope }, include: { filingPackages: true, serviceRecords: { include: { attempts: true } } }, orderBy: { createdAt: "desc" } });
  }

  async createProceeding(user: RequestUser, input: any) {
    await this.assertMatter(user, input.matterId);
    const proceeding = await this.prisma.client.courtProceeding.create({ data: { ...input, filedAt: input.filedAt ? new Date(input.filedAt) : undefined } });
    await this.audit.record({ firmId: user.firmId, actorUserId: user.id, action: "court.proceeding_created", entityType: "court_proceeding", entityId: proceeding.id, matterId: input.matterId, metadata: { caseNumber: proceeding.caseNumber, courtName: proceeding.courtName } });
    return proceeding;
  }

  async createFiling(user: RequestUser, input: any) {
    await this.assertMatter(user, input.matterId);
    if (input.proceedingId && !await this.prisma.client.courtProceeding.findFirst({ where: { id: input.proceedingId, matterId: input.matterId } })) throw new BadRequestException("Proceeding does not belong to this matter");
    await this.assertMatterDocument(user, input.matterId, input.documentId, input.documentVersionId, input.documentId ? ["APPROVED", "SIGNED", "FILED"] : undefined);
    return this.prisma.client.$transaction(async (tx) => {
      const filing = await tx.courtFilingPackage.create({ data: { ...input, status: "READY_TO_FILE" } });
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action: "court.filing_package_created",
        entityType: "court_filing_package", entityId: filing.id, matterId: input.matterId,
        metadata: { courtStation: filing.courtStation, status: filing.status, documentVersionId: filing.documentVersionId }
      }, tx);
      return filing;
    });
  }

  async updateFiling(user: RequestUser, id: string, input: Record<string, unknown>) {
    const filing = await this.filingFor(user, id);
    if (filing.status !== "READY_TO_FILE") throw new BadRequestException("Only a prepared filing package can be edited; record a correction package after submission");
    await this.assertMatterDocument(user, filing.matterId, input.documentId as string | undefined, input.documentVersionId as string | undefined, input.documentId ? ["APPROVED", "SIGNED", "FILED"] : undefined);
    return this.saveFiling(user, filing, input as Prisma.CourtFilingPackageUncheckedUpdateManyInput,
      "court.filing_package_updated", { changedKeys: Object.keys(input) });
  }

  async transitionFiling(user: RequestUser, id: string, input: any) {
    const filing = await this.filingFor(user, id);
    if (input.action === "SUBMIT") {
      if (filing.status === "SUBMITTED" && filing.filingReference === input.filingReference?.trim()) return filing;
      if (filing.status !== "READY_TO_FILE") throw new BadRequestException("Only a prepared filing package can be recorded as submitted");
      if (!filing.documentId || !filing.documentVersionId || !filing.filingMethod || !input.filingReference?.trim()) throw new BadRequestException("Recording submission requires its approved document version, filing method, and actual filing reference");
      await this.assertMatterDocument(user, filing.matterId, filing.documentId, filing.documentVersionId, ["APPROVED", "SIGNED", "FILED"]);
      const filingReference = input.filingReference.trim();
      return this.saveFiling(user, filing, {
        status: "SUBMITTED", submittedAt: new Date(input.submittedAt), submittedById: user.id, filingReference
      }, "court.filing_submitted", { filingReference, filingMethod: filing.filingMethod });
    }
    if (input.action === "ACCEPT") {
      if (filing.status === "ACCEPTED" && filing.courtReceiptDocumentId === input.courtReceiptDocumentId && filing.courtReceiptDocumentVersionId === input.courtReceiptDocumentVersionId) return filing;
      if (filing.status !== "SUBMITTED") throw new BadRequestException("Only a submitted filing can be recorded as accepted");
      if (!filing.documentId || !filing.documentVersionId || !filing.filingReference || !input.courtReceiptDocumentId || !input.courtReceiptDocumentVersionId) throw new BadRequestException("Acceptance requires a submitted document/version, filing reference, and court receipt document version");
      await this.assertMatterDocument(user, filing.matterId, input.courtReceiptDocumentId, input.courtReceiptDocumentVersionId);
      const { courtReceiptDocumentId, courtReceiptDocumentVersionId } = input;
      return this.saveFiling(user, filing, {
        status: "ACCEPTED", acceptedAt: new Date(input.acceptedAt), courtReceiptDocumentId,
        courtReceiptDocumentVersionId, verifiedById: user.id, verifiedAt: new Date()
      }, "court.filing_accepted", { filingReference: filing.filingReference, courtReceiptDocumentId, courtReceiptDocumentVersionId });
    }
    if (input.action === "REJECT") {
      if (filing.status === "REJECTED" && filing.rejectionDocumentId === input.rejectionDocumentId && filing.rejectionDocumentVersionId === input.rejectionDocumentVersionId && filing.rejectionReason === input.reason) return filing;
      if (filing.status !== "SUBMITTED") throw new BadRequestException("Only a submitted filing can be recorded as rejected");
      if (!input.rejectionDocumentId || !input.rejectionDocumentVersionId) throw new BadRequestException("Rejection requires the registry evidence document version");
      await this.assertMatterDocument(user, filing.matterId, input.rejectionDocumentId, input.rejectionDocumentVersionId);
      const { reason, rejectionDocumentId, rejectionDocumentVersionId } = input;
      return this.saveFiling(user, filing, {
        status: "REJECTED", rejectedAt: new Date(input.rejectedAt), rejectionReason: reason,
        failureReason: reason, rejectionDocumentId, rejectionDocumentVersionId
      }, "court.filing_rejected", { reason, rejectionDocumentId, rejectionDocumentVersionId });
    }
    throw new BadRequestException("Unknown filing transition");
  }

  async createServiceRecord(user: RequestUser, input: any) {
    await this.assertMatter(user, input.matterId);
    await this.assertMatterDocument(user, input.matterId, input.documentId, input.documentVersionId, ["APPROVED", "SIGNED", "FILED"]);
    if (input.proceedingId && !await this.prisma.client.courtProceeding.findFirst({ where: { id: input.proceedingId, matterId: input.matterId } })) throw new BadRequestException("Proceeding does not belong to this matter");
    return this.prisma.client.$transaction(async (tx) => {
      const record = await tx.serviceRecord.create({
        data: {
          ...input, status: "REQUESTED",
          assignedDate: input.assignedDate ? new Date(input.assignedDate) : undefined,
          dueDate: input.dueDate ? new Date(input.dueDate) : undefined
        }
      });
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action: "court.service_requested", entityType: "service_record",
        entityId: record.id, matterId: input.matterId,
        metadata: { dueDate: record.dueDate, documentVersionId: record.documentVersionId }
      }, tx);
      return record;
    });
  }

  async addServiceAttempt(user: RequestUser, recordId: string, input: any) {
    const record = await this.serviceFor(user, recordId);
    const priorAttempt = await this.prisma.client.serviceAttempt.findFirst({ where: { serviceRecordId: recordId, idempotencyKey: input.idempotencyKey } });
    if (priorAttempt) return { record, attempt: priorAttempt, replayed: true };
    if (["SERVED", "FILED"].includes(record.status)) throw new BadRequestException("No further service attempt can be recorded after service is evidenced");
    if (input.served && input.returnedService) throw new BadRequestException("Choose either effected service or returned service");
    if (input.served && (!input.affidavitDocumentId || !input.affidavitDocumentVersionId)) throw new BadRequestException("Recording service as effected requires an affidavit document version");
    await this.assertMatterDocument(user, record.matterId, input.affidavitDocumentId, input.affidavitDocumentVersionId);
    await this.assertMatterDocument(user, record.matterId, input.substituteServiceOrderDocumentId, input.substituteServiceOrderDocumentVersionId);
    if (input.nextDeadlineId && !await this.prisma.client.deadline.findFirst({ where: { id: input.nextDeadlineId, matterId: record.matterId }, select: { id: true } })) {
      throw new BadRequestException("Next service deadline does not belong to this matter");
    }
    return this.prisma.client.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`court-service:${recordId}`}))`;
      const current = await tx.serviceRecord.findUniqueOrThrow({ where: { id: recordId } });
      const replay = await tx.serviceAttempt.findFirst({ where: { serviceRecordId: recordId, idempotencyKey: input.idempotencyKey } });
      if (replay) return { record: current, attempt: replay, replayed: true };
      if (["SERVED", "FILED"].includes(current.status)) throw new ConflictException("Service now has evidence. Reload the record.");
      const latest = await tx.serviceAttempt.findFirst({ where: { serviceRecordId: recordId }, orderBy: { attemptNo: "desc" } });
      const attempt = await tx.serviceAttempt.create({ data: { serviceRecordId: recordId, idempotencyKey: input.idempotencyKey, attemptNo: (latest?.attemptNo ?? 0) + 1, attemptedAt: new Date(input.attemptedAt), outcome: input.outcome, serviceAddress: input.serviceAddress, affidavitDocumentId: input.affidavitDocumentId, affidavitDocumentVersionId: input.affidavitDocumentVersionId, substituteServiceOrderDocumentId: input.substituteServiceOrderDocumentId, substituteServiceOrderDocumentVersionId: input.substituteServiceOrderDocumentVersionId, returnedService: Boolean(input.returnedService), failureReason: input.failureReason, notes: input.notes } });
      const status = input.served ? "SERVED" : input.returnedService ? "RETURNED" : "ATTEMPTED";
      const updated = await tx.serviceRecord.update({
        where: { id: recordId },
        data: {
          status, serviceDate: input.served ? new Date(input.attemptedAt) : undefined,
          affidavitDocumentId: input.affidavitDocumentId,
          affidavitDocumentVersionId: input.affidavitDocumentVersionId,
          affidavitStatus: input.served ? "RECEIVED" : undefined,
          substituteServiceOrderDocumentId: input.substituteServiceOrderDocumentId,
          substituteServiceOrderDocumentVersionId: input.substituteServiceOrderDocumentVersionId,
          returnedService: Boolean(input.returnedService), nextAction: input.nextAction, nextDeadlineId: input.nextDeadlineId
        }
      });
      await this.audit.record({ firmId: user.firmId, actorUserId: user.id, action: "court.service_attempt_recorded", entityType: "service_record", entityId: recordId, matterId: record.matterId, metadata: { attemptNo: attempt.attemptNo, outcome: attempt.outcome, status: updated.status, affidavitDocumentId: input.affidavitDocumentId, affidavitDocumentVersionId: input.affidavitDocumentVersionId, idempotencyKey: input.idempotencyKey } }, tx);
      return { record: updated, attempt, replayed: false };
    });
  }

  async fileAffidavit(user: RequestUser, recordId: string, input: { affidavitDocumentId: string; affidavitDocumentVersionId: string; filingReference: string; filedAt: string }) {
    const record = await this.serviceFor(user, recordId);
    if (record.status === "FILED" && record.affidavitDocumentId === input.affidavitDocumentId && record.affidavitDocumentVersionId === input.affidavitDocumentVersionId && record.affidavitFilingReference === input.filingReference) return record;
    if (record.status !== "SERVED") throw new BadRequestException("Only served records with evidence can have an affidavit filed");
    if (record.affidavitDocumentId !== input.affidavitDocumentId || record.affidavitDocumentVersionId !== input.affidavitDocumentVersionId) throw new BadRequestException("File the same affidavit version recorded as service evidence");
    await this.assertMatterDocument(user, record.matterId, input.affidavitDocumentId, input.affidavitDocumentVersionId);
    return this.prisma.client.$transaction(async (tx) => {
      const { count } = await tx.serviceRecord.updateMany({
        where: { id: recordId, status: "SERVED", updatedAt: record.updatedAt },
        data: {
          affidavitFiledAt: new Date(input.filedAt), affidavitFilingReference: input.filingReference,
          affidavitFiledById: user.id, affidavitStatus: "FILED", status: "FILED"
        }
      });
      if (count !== 1) throw new ConflictException("Service record changed. Reload and review its current state.");
      await this.audit.record({
        firmId: user.firmId, actorUserId: user.id, action: "court.service_affidavit_filed",
        entityType: "service_record", entityId: recordId, matterId: record.matterId,
        metadata: {
          affidavitDocumentId: input.affidavitDocumentId,
          affidavitDocumentVersionId: input.affidavitDocumentVersionId,
          filingReference: input.filingReference
        }
      }, tx);
      return tx.serviceRecord.findUniqueOrThrow({ where: { id: recordId } });
    });
  }
}
