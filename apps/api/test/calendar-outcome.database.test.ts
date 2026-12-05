import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { NotFoundException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { CalendarService } from "../src/modules/calendar/calendar.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

const enabled = process.env.RUN_COURT_OUTCOME_DB_ACCEPTANCE === "1";

test("court outcome atomically persists linked records, enforces matter access, and replays without duplicates", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for isolated court outcome acceptance");
  assert.match(new URL(databaseUrl).pathname.slice(1), /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  let firmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Court outcome acceptance ${nonce}` } });
    firmId = firm.id;
    const branch = await prisma.branch.create({
      data: { firmId, name: "Court outcome acceptance branch", code: `C${nonce.slice(0, 8)}` },
    });
    const actor = await prisma.user.create({ data: {
      firmId, email: `court-actor-${nonce}@example.test`, fullName: "Court Outcome Actor", status: "ACTIVE",
    } });
    const assignee = await prisma.user.create({ data: {
      firmId, email: `court-assignee-${nonce}@example.test`, fullName: "Court Outcome Assignee", status: "ACTIVE",
    } });
    const unauthorized = await prisma.user.create({ data: {
      firmId, email: `court-outside-${nonce}@example.test`, fullName: "Restricted User", status: "ACTIVE",
    } });
    const client = await prisma.client.create({ data: {
      firmId, displayName: `Court Outcome Client ${nonce}`, phone: "+254700123456", status: "ACTIVE",
    } });
    const matter = await prisma.matter.create({ data: {
      firmId,
      clientId: client.id,
      internalReference: `TEST/COURT/${nonce}/001`,
      title: "Court outcome acceptance matter",
      practiceArea: "Civil Litigation",
      matterType: "Civil claim",
      originatingBranchId: branch.id,
      responsibleBranchId: branch.id,
      supervisingUserId: actor.id,
      currentStageOwnerId: assignee.id,
    } });
    await prisma.matterAccess.create({ data: { matterId: matter.id, userId: actor.id, access: "EDIT" } });
    const appearanceAt = new Date(Date.now() + 2 * 86_400_000);
    const courtEvent = await prisma.calendarEvent.create({ data: {
      firmId,
      matterId: matter.id,
      title: "Court mention acceptance fixture",
      eventType: "COURT",
      startAt: appearanceAt,
      endAt: new Date(appearanceAt.getTime() + 2 * 3_600_000),
      location: "Acceptance court station",
      organizerId: actor.id,
      assignedUserId: assignee.id,
      editPolicy: "REASON_REQUIRED",
      status: "SCHEDULED",
    } });

    let queuedUpdates = 0;
    const queueJobIds: string[] = [];
    const prismaService = { client: prisma } as unknown as PrismaService;
    const service = new CalendarService(
      prismaService,
      new AuditService(prismaService),
      { add: async (_queue: string, _name: string, _data: unknown, options: { jobId?: string }) => {
        queuedUpdates += 1;
        queueJobIds.push(options.jobId || "");
      } } as any,
      new RecordAccessService(prismaService),
    );
    const nextDate = new Date(Date.now() + 14 * 86_400_000);
    const officialDueAt = new Date(Date.now() + 30 * 86_400_000);
    const input = {
      status: "adjourned",
      outcome: "The court adjourned the matter and directed written submissions.",
      directions: "Written submissions to be filed by the official date.",
      nextDate: nextDate.toISOString(),
      deadline: {
        officialDueAt: officialDueAt.toISOString(),
        title: "File written submissions",
        taskTitle: "Prepare written submissions",
        assignedToId: assignee.id,
      },
    };

    const first = await service.completeFromCourtOutcome(firmId, actor.id, courtEvent.id, input);
    assert.equal(first.replayed, false);
    assert.ok(first.outcome.id);
    assert.ok(first.nextEvent?.id);
    assert.ok(first.deadline?.id);
    assert.ok(first.deadlineEvent?.id);
    assert.ok(first.task?.id);

    const persistedEvent = await prisma.calendarEvent.findUniqueOrThrow({ where: { id: courtEvent.id } });
    const persistedOutcome = await prisma.courtOutcomeRecord.findUniqueOrThrow({ where: { eventId: courtEvent.id } });
    const persistedDeadline = await prisma.deadline.findUniqueOrThrow({ where: { id: persistedOutcome.deadlineId! } });
    const persistedDeadlineEvent = await prisma.calendarEvent.findUniqueOrThrow({ where: { id: persistedOutcome.deadlineEventId! } });
    const persistedTask = await prisma.task.findUniqueOrThrow({ where: { id: persistedOutcome.taskId! } });
    assert.equal(persistedEvent.status, "adjourned");
    assert.equal(persistedOutcome.nextEventId, first.nextEvent?.id);
    assert.equal(persistedDeadline.officialDueAt.toISOString(), officialDueAt.toISOString());
    assert.equal(persistedDeadline.internalTargetAt?.toISOString(), new Date(officialDueAt.getTime() - 3 * 86_400_000).toISOString());
    assert.equal(persistedDeadline.immutable, true);
    assert.equal(persistedDeadlineEvent.editPolicy, "LOCKED");
    assert.equal(persistedTask.calendarEventId, persistedDeadlineEvent.id);
    assert.equal(persistedTask.officialDeadlineAt?.toISOString(), officialDueAt.toISOString());
    assert.equal(persistedTask.assignedToId, assignee.id);
    assert.equal(await prisma.deadlineRevision.count({ where: { deadlineId: persistedDeadline.id } }), 1);
    assert.equal(await prisma.courtOutcomeRecord.count({ where: { eventId: courtEvent.id } }), 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: courtEvent.id, action: "court.outcome_recorded" } }), 1);

    const replay = await service.completeFromCourtOutcome(firmId, actor.id, courtEvent.id, {
      ...input,
      outcome: "This retry must not replace the saved court record.",
    });
    assert.equal(replay.replayed, true);
    assert.equal(replay.outcome.id, persistedOutcome.id);
    assert.equal(replay.outcome.outcome, input.outcome);
    assert.equal(replay.event?.id, courtEvent.id);
    assert.equal(replay.nextEvent?.id, first.nextEvent?.id);
    assert.equal(replay.deadline?.id, persistedDeadline.id);
    assert.equal(replay.deadlineEvent?.id, persistedDeadlineEvent.id);
    assert.equal(replay.task?.id, persistedTask.id);
    assert.equal(await prisma.calendarEvent.count({ where: { matterId: matter.id, sourceType: "COURT_OUTCOME" } }), 2);
    assert.equal(await prisma.deadline.count({ where: { matterId: matter.id, sourceEventId: courtEvent.id } }), 1);
    assert.equal(await prisma.task.count({ where: { matterId: matter.id, calendarEventId: persistedDeadlineEvent.id } }), 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: courtEvent.id, action: "court.outcome_recorded" } }), 1);
    assert.equal(queuedUpdates, 2, "a replay retries pending sync with the same idempotent queue job id");
    assert.deepEqual(queueJobIds, [`court-outcome-${courtEvent.id}`, `court-outcome-${courtEvent.id}`]);

    await assert.rejects(
      () => service.completeFromCourtOutcome(firmId!, unauthorized.id, courtEvent.id, input),
      NotFoundException,
      "matter restriction is checked before returning an existing outcome",
    );
  } finally {
    if (firmId) {
      await prisma.auditEvent.deleteMany({ where: { firmId } });
      await prisma.task.deleteMany({ where: { matter: { firmId } } });
      await prisma.calendarEvent.deleteMany({ where: { firmId } });
      await prisma.firm.delete({ where: { id: firmId } });
    }
    await prisma.$disconnect();
  }
});
