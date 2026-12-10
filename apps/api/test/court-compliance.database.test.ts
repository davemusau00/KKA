import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { CreateCourtRequirementSchema, UpdateCourtRequirementSchema } from "@kka/contracts";
import { createPrismaClient } from "@kka/database";
import { CourtComplianceService } from "../src/modules/court/court-compliance.service";
import { DocumentAccessService } from "../src/modules/marks/document-access.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { RequestUser } from "../src/platform/auth/auth.types";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

test("pre-trial payloads cannot assert compliance", () => {
  assert.equal(CreateCourtRequirementSchema.safeParse({
    title: "Witness readiness", evidenceKind: "TASK", taskId: null, documentVersionId: null,
    outcomeId: "outcome", requestKey: randomUUID(), isCompliant: true,
  }).success, false);
  assert.equal(UpdateCourtRequirementSchema.safeParse({
    title: "Witness readiness", evidenceKind: "TASK", taskId: null, documentVersionId: "unrelated", revision: 1,
  }).success, false);
});

test("pre-trial checks use same-matter court directions and current task and document evidence", {
  skip: process.env.RUN_COURT_WORKFLOW_DB_ACCEPTANCE !== "1", timeout: 60_000,
}, async () => {
  const url = process.env.DATABASE_URL;
  assert.ok(url);
  assert.match(new URL(url).pathname, /(?:_ci|_test)$/);
  const prisma = createPrismaClient(url);
  let firmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Synthetic pre-trial ${nonce}` } });
    firmId = firm.id;
    const branch = await prisma.branch.create({ data: { firmId, name: "Synthetic branch", code: "CT04" } });
    const client = await prisma.client.create({ data: { firmId, displayName: "Synthetic client" } });
    const advocate = await prisma.user.create({
      data: { firmId, email: `pretrial-${nonce}@example.test`, fullName: "Synthetic Advocate", status: "ACTIVE" },
    });
    const records = await Promise.all(["visible", "other"].map(key => prisma.matter.create({
      data: {
        firmId: firm.id, title: "Synthetic pre-trial matter", internalReference: `CT04/${nonce}/${key}`,
        practiceArea: "Civil Litigation", matterType: "Civil claim", clientId: client.id,
        originatingBranchId: branch.id, responsibleBranchId: branch.id, supervisingUserId: advocate.id,
      },
    })));
    const [matter, otherMatter] = records;
    await prisma.matterAccess.create({ data: { matterId: matter.id, userId: advocate.id, access: "EDIT" } });
    const actors: RequestUser[] = [
      { id: advocate.id, email: advocate.email, fullName: advocate.fullName, firmId, homeBranchId: branch.id,
        roleKeys: ["advocate"], permissions: ["court.view", "court.outcome_record", "task.view", "document.view"] },
      { id: "outside-fixture", email: "outside@example.test", fullName: "Outside", firmId, homeBranchId: branch.id,
        roleKeys: ["advocate"], permissions: ["court.view", "court.outcome_record"] },
    ];
    const [actor, outside] = actors;
    const db = { client: prisma } as unknown as PrismaService;
    const access = new RecordAccessService(db);
    const service = new CourtComplianceService(db, access, new DocumentAccessService(db, access), new AuditService(db));
    assert.deepEqual(await service.read(actor, matter.id), { directions: [] });
    await assert.rejects(service.read(outside, matter.id), NotFoundException);

    const officialDueAt = new Date("2030-01-15T09:00:00Z");
    const deadline = await prisma.deadline.create({
      data: { matterId: matter.id, title: "Exchange witness statements", deadlineType: "FILING", officialDueAt, source: "COURT_ORDER", riskLevel: "HIGH" },
    });
    const createDirection = (matterId: string, deadlineId?: string) => prisma.courtOutcomeRecord.create({
      data: {
        status: "attended", outcome: "Pre-trial directions recorded", directions: "Exchange witness statements",
        recordedById: advocate.id, deadlineId,
        event: { create: {
          matterId, firmId: firm.id, title: "Synthetic directions hearing", eventType: "COURT",
          startAt: new Date(), endAt: new Date(), organizerId: advocate.id, assignedUserId: advocate.id, editPolicy: "REASON_REQUIRED",
        } },
      },
    });
    const direction = await createDirection(matter.id, deadline.id);
    const otherDirection = await createDirection(otherMatter.id);
    assert.equal((await service.read(actor, matter.id)).directions[0].evidence, "PENDING");
    const createTask = (matterId: string) => prisma.task.create({
      data: { matterId, title: "Confirm witnesses", dueAt: officialDueAt, assignedToId: advocate.id, createdById: advocate.id },
    });
    const task = await createTask(matter.id);
    const otherTask = await createTask(otherMatter.id);
    const document = await prisma.document.create({
      data: { matterId: matter.id, title: "Synthetic witness statement", category: "Evidence", documentType: "Witness Statement", ownerUserId: advocate.id },
    });
    const version = await prisma.documentVersion.create({ data: {
      documentId: document.id, versionNumber: 1, storageDriver: "test-fixture", storagePath: `fixture/${nonce}`,
      originalFilename: "witness.pdf", mimeType: "application/pdf", fileSizeBytes: 20n,
      checksumSha256: "a".repeat(64), uploadedById: advocate.id, status: "DRAFT",
    } });
    const fields = { title: "Witness readiness", evidenceKind: "BOTH" as const, taskId: task.id, documentVersionId: version.id };
    const input = { ...fields, outcomeId: direction.id, requestKey: randomUUID() };
    await assert.rejects(service.create(actor, matter.id, { ...input, outcomeId: otherDirection.id }), BadRequestException);
    await assert.rejects(service.create(actor, matter.id, { ...input, taskId: otherTask.id }), BadRequestException);
    await assert.rejects(service.create(outside, matter.id, input), NotFoundException);
    const [saved, replay] = await Promise.all([service.create(actor, matter.id, input), service.create(actor, matter.id, input)]);
    assert.equal(saved.id, replay.id);
    await assert.rejects(service.create(actor, matter.id, { ...input, title: "Changed retry" }), ConflictException);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: saved.id, action: "court.compliance_requirement_created" } }), 1);

    const read = () => service.read(actor, matter.id);
    const initial = (await read()).directions[0];
    assert.equal(initial.deadline?.officialDueAt, officialDueAt.toISOString());
    assert.equal(initial.requirements[0].evidence, "PENDING");
    assert.equal(initial.requirements[0].blockers.length, 2);
    await prisma.task.update({ where: { id: task.id }, data: { status: "COMPLETED", completedAt: new Date() } });
    assert.equal((await read()).directions[0].requirements[0].evidence, "PENDING");
    await prisma.documentVersion.update({ where: { id: version.id }, data: { status: "APPROVED" } });
    const evidenced = (await read()).directions[0];
    assert.equal(evidenced.evidence, "COMPLETE");
    assert.equal(evidenced.requirements[0].evidence, "COMPLETE");

    const redacted = await service.read({ ...actor, permissions: ["court.view"] }, matter.id);
    assert.equal(redacted.directions[0].evidence, "RESTRICTED");
    assert.equal(redacted.directions[0].requirements[0].evidence, "RESTRICTED");
    assert.equal(redacted.directions[0].requirements[0].documentVersionId, null);
    assert.equal(redacted.directions[0].requirements[0].task, null);
    await prisma.document.update({ where: { id: document.id }, data: { confidentialityLevel: "SEALED" } });
    assert.equal((await read()).directions[0].requirements[0].document, null);
    await assert.rejects(service.update(actor, matter.id, saved.id, { ...fields, documentVersionId: null, revision: 1 }), ForbiddenException);
    await prisma.document.update({ where: { id: document.id }, data: { confidentialityLevel: "STANDARD" } });

    await service.update(actor, matter.id, saved.id, { ...fields, title: "Witness readiness reviewed", revision: 1 });
    await assert.rejects(service.update(actor, matter.id, saved.id, { ...fields, revision: 1 }), ConflictException);
    assert.equal((await read()).directions[0].requirements[0].title, "Witness readiness reviewed");
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: saved.id, action: "court.compliance_requirement_updated" } }), 1);

    await prisma.task.update({ where: { id: task.id }, data: { status: "TODO", completedAt: null } });
    const reopened = (await read()).directions[0].requirements[0];
    assert.equal(reopened.evidence, "PENDING");
    assert.deepEqual(reopened.blockers, ["Linked task is incomplete."]);
  } finally {
    if (firmId) {
      await prisma.auditEvent.deleteMany({ where: { firmId } });
      await prisma.task.deleteMany({ where: { matter: { firmId } } });
      await prisma.document.deleteMany({ where: { matter: { firmId } } });
      await prisma.calendarEvent.deleteMany({ where: { firmId } });
      await prisma.firm.delete({ where: { id: firmId } });
    }
    await prisma.$disconnect();
  }
});
