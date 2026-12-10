import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { CourtService } from "../src/modules/court/court.service";
import { DocumentAccessService } from "../src/modules/marks/document-access.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { RequestUser } from "../src/platform/auth/auth.types";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

const enabled = process.env.RUN_COURT_WORKFLOW_DB_ACCEPTANCE === "1";

test("court filing and service records require stored evidence, preserve versions, enforce transitions and survive reload", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for isolated court workflow acceptance");
  assert.match(new URL(databaseUrl).pathname.slice(1), /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  let firmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Court workflow acceptance ${nonce}` } });
    firmId = firm.id;
    const branch = await prisma.branch.create({ data: { firmId, name: "Court workflow branch", code: `C${nonce.slice(0, 8)}` } });
    const actor = await prisma.user.create({ data: { firmId, email: `court-workflow-${nonce}@example.test`, fullName: "Court Workflow Clerk", status: "ACTIVE" } });
    const outside = await prisma.user.create({ data: { firmId, email: `court-outside-${nonce}@example.test`, fullName: "Outside Matter User", status: "ACTIVE" } });
    const client = await prisma.client.create({ data: { firmId, displayName: `Court workflow client ${nonce}`, phone: "+254700111222", status: "ACTIVE" } });
    const matter = await prisma.matter.create({ data: {
      firmId, clientId: client.id, internalReference: `TEST/CT07/${nonce}/001`, title: "Synthetic court workflow matter",
      practiceArea: "Civil Litigation", matterType: "Civil claim", originatingBranchId: branch.id,
      responsibleBranchId: branch.id, supervisingUserId: actor.id, currentStageOwnerId: actor.id,
    } });
    await prisma.matterAccess.create({ data: { matterId: matter.id, userId: actor.id, access: "EDIT" } });

    const document = async (title: string, versionStatus: "DRAFT" | "APPROVED" = "APPROVED") => {
      const row = await prisma.document.create({ data: {
        matterId: matter.id, title, category: "Court Evidence", documentType: title,
        ownerUserId: actor.id, confidentialityLevel: "STANDARD",
      } });
      const version = await prisma.documentVersion.create({ data: {
        documentId: row.id, versionNumber: 1, storageDriver: "test-fixture", storagePath: `court-acceptance/${nonce}/${row.id}`,
        originalFilename: `${title.replaceAll(" ", "-")}.pdf`, mimeType: "application/pdf", fileSizeBytes: 32n,
        checksumSha256: "a".repeat(64), uploadedById: actor.id, status: versionStatus,
      } });
      await prisma.document.update({ where: { id: row.id }, data: { currentVersionId: version.id } });
      return { documentId: row.id, versionId: version.id };
    };

    const pleading = await document("Approved synthetic pleading");
    const receipt = await document("Synthetic court receipt", "DRAFT");
    const rejection = await document("Synthetic registry rejection", "DRAFT");
    const summons = await document("Approved synthetic summons");
    const affidavit = await document("Synthetic signed affidavit", "DRAFT");
    const mismatched = await document("Different synthetic document", "DRAFT");

    const principal: RequestUser = {
      id: actor.id, firmId, email: actor.email, fullName: actor.fullName, homeBranchId: branch.id,
      roleKeys: ["court_clerk"], permissions: ["court.view", "court.filing_manage", "court.service_manage", "document.view"],
    };
    const outsidePrincipal: RequestUser = {
      id: outside.id, firmId, email: outside.email, fullName: outside.fullName, homeBranchId: branch.id,
      roleKeys: ["advocate"], permissions: ["court.view", "court.filing_manage", "court.service_manage"],
    };
    const prismaService = { client: prisma } as unknown as PrismaService;
    const access = new RecordAccessService(prismaService);
    const court = new CourtService(prismaService, new AuditService(prismaService), access, new DocumentAccessService(prismaService, access));

    await assert.rejects(() => court.createFiling(principal, {
      matterId: matter.id, courtStation: "Synthetic registry", filingMethod: "MANUAL_CTS",
      documentId: receipt.documentId, documentVersionId: receipt.versionId,
    }), BadRequestException, "an unapproved version cannot prepare a filing package");
    const sealed = await document("Synthetic sealed pleading");
    await prisma.document.update({ where: { id: sealed.documentId }, data: { confidentialityLevel: "SEALED" } });
    await assert.rejects(() => court.createFiling(principal, {
      matterId: matter.id, courtStation: "Synthetic registry", filingMethod: "MANUAL_CTS",
      documentId: sealed.documentId, documentVersionId: sealed.versionId,
    }), ForbiddenException, "court permission cannot bypass document confidentiality");

    const prepared = await court.createFiling(principal, {
      matterId: matter.id, courtStation: "Synthetic registry", filingMethod: "MANUAL_CTS",
      documentId: pleading.documentId, documentVersionId: pleading.versionId,
    });
    await assert.rejects(() => court.transitionFiling(principal, prepared.id, {
      action: "ACCEPT", acceptedAt: new Date().toISOString(), courtReceiptDocumentId: receipt.documentId,
      courtReceiptDocumentVersionId: receipt.versionId,
    }), BadRequestException, "acceptance cannot skip actual submission");
    await assert.rejects(() => court.transitionFiling(principal, prepared.id, {
      action: "REJECT", rejectedAt: new Date().toISOString(), reason: "Not submitted", rejectionDocumentId: rejection.documentId,
      rejectionDocumentVersionId: rejection.versionId,
    }), BadRequestException, "a prepared filing cannot be recorded as rejected by registry");

    const submissionInput = { action: "SUBMIT", submittedAt: new Date().toISOString(), filingReference: "SYN-CTS-001" };
    const submitted = await court.transitionFiling(principal, prepared.id, submissionInput);
    assert.equal(submitted.status, "SUBMITTED");
    assert.equal(submitted.filingReference, submissionInput.filingReference);
    const submissionReplay = await court.transitionFiling(principal, prepared.id, submissionInput);
    assert.equal(submissionReplay.id, prepared.id, "same CTS reference is a safe submission retry");
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: prepared.id, action: "court.filing_submitted" } }), 1);

    await assert.rejects(() => court.transitionFiling(principal, prepared.id, {
      action: "ACCEPT", acceptedAt: new Date().toISOString(), courtReceiptDocumentId: receipt.documentId,
      courtReceiptDocumentVersionId: pleading.versionId,
    }), BadRequestException, "receipt version must belong to the receipt document");
    const acceptedAt = new Date().toISOString();
    const accepted = await court.transitionFiling(principal, prepared.id, {
      action: "ACCEPT", acceptedAt, courtReceiptDocumentId: receipt.documentId,
      courtReceiptDocumentVersionId: receipt.versionId,
    });
    assert.equal(accepted.status, "ACCEPTED");
    assert.equal(accepted.courtReceiptDocumentVersionId, receipt.versionId);
    assert.equal((await court.transitionFiling(principal, prepared.id, {
      action: "ACCEPT", acceptedAt, courtReceiptDocumentId: receipt.documentId,
      courtReceiptDocumentVersionId: receipt.versionId,
    })).id, accepted.id, "identical acceptance replay returns the persisted filing");
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: prepared.id, action: "court.filing_accepted" } }), 1);

    const rejectedPackage = await court.createFiling(principal, {
      matterId: matter.id, courtStation: "Synthetic registry", filingMethod: "MANUAL_CTS",
      documentId: pleading.documentId, documentVersionId: pleading.versionId,
    });
    await court.transitionFiling(principal, rejectedPackage.id, { ...submissionInput, filingReference: "SYN-CTS-002" });
    const rejected = await court.transitionFiling(principal, rejectedPackage.id, {
      action: "REJECT", rejectedAt: new Date().toISOString(), reason: "Synthetic registry evidence requires correction",
      rejectionDocumentId: rejection.documentId, rejectionDocumentVersionId: rejection.versionId,
    });
    assert.equal(rejected.status, "REJECTED");
    assert.equal(rejected.rejectionDocumentVersionId, rejection.versionId);

    const serviceRecord = await court.createServiceRecord(principal, {
      matterId: matter.id, documentId: summons.documentId, documentVersionId: summons.versionId,
      partyName: "Synthetic respondent", partyAddress: "Synthetic address", processServerName: "Synthetic process server",
      serviceMethod: "Personal service", dueDate: new Date(Date.now() + 7 * 86_400_000).toISOString(),
    });
    const attemptAt = new Date().toISOString();
    const idempotencyKey = randomUUID();
    await assert.rejects(() => court.addServiceAttempt(principal, serviceRecord.id, {
      idempotencyKey, attemptedAt: attemptAt, outcome: "Delivered", served: true,
    }), BadRequestException, "service cannot be marked effected without an affidavit version");
    await assert.rejects(() => court.addServiceAttempt(principal, serviceRecord.id, {
      idempotencyKey, attemptedAt: attemptAt, outcome: "Delivered", served: true,
      affidavitDocumentId: affidavit.documentId, affidavitDocumentVersionId: mismatched.versionId,
    }), BadRequestException, "affidavit version must belong to the selected affidavit document");
    await assert.rejects(() => court.fileAffidavit(principal, serviceRecord.id, {
      affidavitDocumentId: affidavit.documentId, affidavitDocumentVersionId: affidavit.versionId,
      filingReference: "SYN-AFF-001", filedAt: attemptAt,
    }), BadRequestException, "affidavit filing cannot precede evidenced service");

    const attemptInput = {
      idempotencyKey, attemptedAt: attemptAt, outcome: "Served at recorded address", serviceAddress: "Synthetic address",
      affidavitDocumentId: affidavit.documentId, affidavitDocumentVersionId: affidavit.versionId,
      served: true, returnedService: false,
    };
    const concurrentAttempts = await Promise.all([
      court.addServiceAttempt(principal, serviceRecord.id, attemptInput),
      court.addServiceAttempt(principal, serviceRecord.id, attemptInput),
    ]);
    const firstAttempt = concurrentAttempts.find((result) => !result.replayed)!;
    assert.equal(concurrentAttempts.filter((result) => result.replayed).length, 1);
    assert.equal(concurrentAttempts[0].attempt.id, concurrentAttempts[1].attempt.id);
    assert.equal(firstAttempt.record.status, "SERVED");
    assert.equal(firstAttempt.record.affidavitDocumentVersionId, affidavit.versionId);
    assert.equal(firstAttempt.attempt.attemptNo, 1);
    const replayAttempt = await court.addServiceAttempt(principal, serviceRecord.id, attemptInput);
    assert.equal(replayAttempt.attempt.id, firstAttempt.attempt.id);
    assert.equal(replayAttempt.replayed, true);
    assert.equal(await prisma.serviceAttempt.count({ where: { serviceRecordId: serviceRecord.id } }), 1);

    const filedAt = new Date().toISOString();
    const filed = await court.fileAffidavit(principal, serviceRecord.id, {
      affidavitDocumentId: affidavit.documentId, affidavitDocumentVersionId: affidavit.versionId,
      filingReference: "SYN-AFF-001", filedAt,
    });
    assert.equal(filed.status, "FILED");
    assert.equal(filed.affidavitFilingReference, "SYN-AFF-001");
    assert.equal(filed.affidavitFiledAt?.toISOString(), filedAt);

    await assert.rejects(() => court.transitionFiling(outsidePrincipal, prepared.id, {
      action: "SUBMIT", submittedAt: new Date().toISOString(), filingReference: "SYN-CTS-003",
    }), NotFoundException, "matter access is checked even for an existing filing id");
    assert.equal((await court.listFilings(principal, matter.id)).some((row) => row.id === prepared.id), true);
    assert.equal((await court.listFilings(outsidePrincipal, matter.id)).length, 0, "restricted users receive no filing rows");
    assert.equal((await court.listServiceRecords(principal, matter.id)).find((row) => row.id === serviceRecord.id)?.attempts.length, 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: serviceRecord.id, action: "court.service_attempt_recorded" } }), 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: serviceRecord.id, action: "court.service_affidavit_filed" } }), 1);

    const reloadedFiling = await prisma.courtFilingPackage.findUniqueOrThrow({ where: { id: prepared.id } });
    const reloadedService = await prisma.serviceRecord.findUniqueOrThrow({ where: { id: serviceRecord.id }, include: { attempts: true } });
    assert.equal(reloadedFiling.courtReceiptDocumentVersionId, receipt.versionId);
    assert.equal(reloadedFiling.status, "ACCEPTED");
    assert.equal(reloadedService.status, "FILED");
    assert.equal(reloadedService.attempts[0]?.affidavitDocumentVersionId, affidavit.versionId);
  } finally {
    if (firmId) {
      await prisma.auditEvent.deleteMany({ where: { firmId } });
      const matterIds = (await prisma.matter.findMany({ where: { firmId }, select: { id: true } })).map((row) => row.id);
      await prisma.courtFilingPackage.deleteMany({ where: { matterId: { in: matterIds } } });
      await prisma.serviceRecord.deleteMany({ where: { matterId: { in: matterIds } } });
      await prisma.document.deleteMany({ where: { matter: { firmId } } });
      await prisma.firm.delete({ where: { id: firmId } });
    }
    await prisma.$disconnect();
  }
});
