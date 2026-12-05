import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { MattersService } from "../src/modules/matters/matters.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { RequestUser } from "../src/platform/auth/auth.types";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

const enabled = process.env.RUN_MATTER_STAGE_DB_ACCEPTANCE === "1";

test("matter stage transition enforces database gates and persists an acknowledged handoff", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for isolated matter stage acceptance");
  const databaseName = new URL(databaseUrl).pathname.slice(1);
  assert.match(databaseName, /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  let firmId: string | undefined;
  let otherFirmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Stage transition acceptance ${nonce}` } });
    firmId = firm.id;
    const otherFirm = await prisma.firm.create({ data: { name: `Other stage transition firm ${nonce}` } });
    otherFirmId = otherFirm.id;
    const branch = await prisma.branch.create({ data: { firmId, name: "Acceptance branch", code: `S${nonce.slice(0, 8)}` } });
    const partner = await prisma.user.create({ data: {
      firmId, email: `partner-${nonce}@example.test`, fullName: "Acceptance Partner", status: "ACTIVE"
    } });
    const owner = await prisma.user.create({ data: {
      firmId, email: `owner-${nonce}@example.test`, fullName: "Acceptance Stage Owner", status: "ACTIVE"
    } });
    const outsideOwner = await prisma.user.create({ data: {
      firmId: otherFirm.id, email: `outside-${nonce}@example.test`, fullName: "Outside Stage Owner", status: "ACTIVE"
    } });
    const client = await prisma.client.create({ data: {
      firmId, displayName: `Acceptance Client ${nonce}`, phone: "+254700123456", status: "ACTIVE"
    } });
    const template = await prisma.workflowTemplate.create({ data: {
      firmId, name: `Acceptance workflow ${nonce}`, practiceArea: "Personal Injury", matterType: "Test Matter"
    } });
    const version = await prisma.workflowVersion.create({ data: { templateId: template.id, version: 1, status: "PUBLISHED" } });
    const stageOne = await prisma.workflowStage.create({ data: {
      workflowVersionId: version.id, stageNumber: 1, code: "INTAKE", name: "Intake",
      responsibleRoleKeys: [], allowedNextStageCodes: ["REVIEW"], requiredTaskTitles: ["Complete verified handoff task"],
      requiredDocumentTypes: [], checklistItems: [], autoCreateTasks: [],
    } });
    await prisma.workflowStage.create({ data: {
      workflowVersionId: version.id, stageNumber: 2, code: "REVIEW", name: "Review",
      responsibleRoleKeys: [], allowedNextStageCodes: [], requiredTaskTitles: [], requiredDocumentTypes: [],
      checklistItems: [], autoCreateTasks: [],
    } });
    await prisma.workflowStage.create({ data: {
      workflowVersionId: version.id, stageNumber: 3, code: "FILING", name: "Filing",
      responsibleRoleKeys: [], allowedNextStageCodes: [], requiredTaskTitles: [], requiredDocumentTypes: [],
      checklistItems: [], autoCreateTasks: [],
    } });
    const matter = await prisma.matter.create({ data: {
      firmId, clientId: client.id, internalReference: `TEST/${nonce}/001`, title: "Stage acceptance matter",
      practiceArea: "Personal Injury", matterType: "Test Matter", workflowVersionId: version.id,
      originatingBranchId: branch.id, responsibleBranchId: branch.id, supervisingUserId: partner.id,
      currentStageOwnerId: owner.id, currentStageId: 1,
    } });
    await prisma.matterStageInstance.create({ data: { matterId: matter.id, workflowStageId: stageOne.id, ownerUserId: owner.id } });
    const task = await prisma.task.create({ data: {
      matterId: matter.id, stageNumber: 1, title: "Complete verified handoff task", assignedToId: owner.id,
      createdById: partner.id, dueAt: new Date(Date.now() + 86_400_000), status: "TODO",
    } });

    const service = new MattersService(
      { client: prisma } as unknown as PrismaService,
      new AuditService({ client: prisma } as unknown as PrismaService),
      {} as any,
      new RecordAccessService({ client: prisma } as unknown as PrismaService),
    );
    const actor: RequestUser = {
      id: partner.id, firmId, email: partner.email, fullName: partner.fullName,
      homeBranchId: branch.id, roleKeys: ["managing_partner"], permissions: ["matter.view", "matter.stage_advance"],
    };
    const recipient: RequestUser = {
      id: owner.id, firmId, email: owner.email, fullName: owner.fullName,
      homeBranchId: branch.id, roleKeys: ["advocate"], permissions: ["matter.view"],
    };

    const blocked = await service.validateTransition(actor, matter.id, 2);
    assert.equal(blocked.canAdvance, false, "an incomplete task blocks the real database gate");
    await assert.rejects(
      () => service.transition(actor, matter.id, { toStageNumber: 3, expectedCurrentStageId: 1, newOwnerUserId: owner.id, handoffNotes: "Skip attempt", override: false }),
      BadRequestException,
      "a skipped stage is rejected",
    );
    await prisma.task.update({ where: { id: task.id }, data: { status: "COMPLETED", completedAt: new Date() } });
    assert.equal((await service.validateTransition(actor, matter.id, 2)).canAdvance, true);
    await assert.rejects(
      () => service.transition(actor, matter.id, { toStageNumber: 2, expectedCurrentStageId: 1, newOwnerUserId: outsideOwner.id, handoffNotes: "Cross firm assignment", override: false }),
      (error: unknown) => error instanceof BadRequestException && error.message.includes("active user in this firm"),
      "a cross-firm stage owner is rejected",
    );

    const transitioned = await service.transition(actor, matter.id, {
      toStageNumber: 2, expectedCurrentStageId: 1, newOwnerUserId: owner.id,
      handoffNotes: "Identity verified; review the signed authority and prepare the next filing.",
      criticalNextAction: "Review signed authority", checklistItems: [{ key: "handoff_1", label: "Identity verified", completed: true }], override: false,
    });
    assert.equal(transitioned.currentStageId, 2);
    const handoff = await prisma.stageHandoff.findFirstOrThrow({ where: { matterId: matter.id }, include: { items: true } });
    assert.equal(handoff.toUserId, owner.id);
    assert.equal(handoff.items.length, 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: matter.id, action: "matter.stage_transitioned" } }), 1);

    const acknowledged = await service.acknowledgeHandoff(recipient, handoff.id);
    assert.equal(acknowledged.acknowledgedByUserId, owner.id);
    const replay = await service.acknowledgeHandoff(recipient, handoff.id);
    assert.equal(replay.acknowledgedAt?.getTime(), acknowledged.acknowledgedAt?.getTime(), "acknowledgment replay returns the canonical saved record");
    await assert.rejects(
      () => service.acknowledgeHandoff(actor, handoff.id),
      ForbiddenException,
      "only the receiving owner can acknowledge",
    );
  } finally {
    const fixtureFirmIds = [firmId, otherFirmId].filter((id): id is string => Boolean(id));
    if (fixtureFirmIds.length) {
      await prisma.auditEvent.deleteMany({ where: { firmId: { in: fixtureFirmIds } } });
      await prisma.numberSequence.deleteMany({ where: { firmId: { in: fixtureFirmIds } } });
      await prisma.task.deleteMany({ where: { matter: { firmId: { in: fixtureFirmIds } } } });
      await prisma.firm.deleteMany({ where: { id: { in: fixtureFirmIds } } });
    }
    await prisma.$disconnect();
  }
});
