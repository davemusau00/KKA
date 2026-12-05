import test from "node:test";
import assert from "node:assert/strict";
import { Prisma } from "@kka/database";
import { CalendarService } from "../src/modules/calendar/calendar.service";
import type { RequestUser } from "../src/platform/auth/auth.types";

const courtEvent = {
  id: "court-1", firmId: "firm-1", matterId: "matter-1", courtProceedingId: "proceeding-1",
  title: "Mention", eventType: "COURT", startAt: new Date("2026-09-14T09:00:00.000Z"),
  endAt: new Date("2026-09-14T11:00:00.000Z"), timezone: "Africa/Nairobi", location: "Milimani",
  assignedUserId: "advocate-1", notes: null
};

test("court outcome persists its derived event, deadline, task, matter action, and audit in one transaction", async () => {
  const calls: string[] = [];
  let auditTransaction: unknown;
  const tx = {
    calendarEvent: {
      update: async () => { calls.push("event.update"); return { ...courtEvent, status: "ADJOURNED", syncState: "PENDING" }; },
      create: async ({ data }: any) => {
        calls.push(`event.create.${data.eventType}`);
        return { id: data.eventType === "COURT" ? "court-2" : "deadline-event-1", ...data };
      }
    },
    user: { findFirst: async () => { calls.push("assignee.lookup"); return { id: "advocate-1" }; } },
    deadline: { create: async ({ data }: any) => { calls.push("deadline.create"); return { id: "deadline-1", ...data }; } },
    deadlineRevision: { create: async () => { calls.push("deadline_revision.create"); return {}; } },
    task: { create: async ({ data }: any) => { calls.push("task.create"); return { id: "task-1", createdAt: new Date(), updatedAt: new Date(), ...data }; } },
    matter: { update: async () => { calls.push("matter.update"); return {}; } },
    courtOutcomeRecord: { create: async ({ data }: any) => { calls.push("outcome.create"); return { id: "outcome-1", recordedAt: new Date(), ...data }; } }
  };
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async () => courtEvent },
      courtOutcomeRecord: { findUnique: async () => null },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx)
    }
  } as any, { record: async (_input: unknown, transaction: unknown) => { calls.push("audit.record"); auditTransaction = transaction; } } as any,
  { add: async () => { calls.push("calendar.queue"); } } as any,
  { canViewMatter: async (_user: RequestUser, matterId: string) => matterId === "matter-1" } as any);

  const result = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", {
    status: "ADJOURNED", outcome: "Adjourned with filing directions.", nextDate: "2026-10-02T09:00:00.000Z",
    deadline: { officialDueAt: "2026-09-30T16:00:00.000Z", title: "File submissions" }
  });

  assert.equal((result as any).outcome.id, "outcome-1");
  assert.equal((result as any).nextEvent.id, "court-2");
  assert.equal((result as any).deadline.id, "deadline-1");
  assert.equal((result as any).deadlineEvent.id, "deadline-event-1");
  assert.equal((result as any).task.id, "task-1");
  assert.deepEqual(calls, ["event.update", "event.create.COURT", "assignee.lookup", "deadline.create", "deadline_revision.create", "event.create.DEADLINE", "task.create", "matter.update", "outcome.create", "audit.record", "calendar.queue"]);
  assert.equal(auditTransaction, tx);
});

test("court outcome retry returns the saved linked records without creating duplicates", async () => {
  let transactions = 0;
  const canonical = {
    id: "outcome-1", eventId: "court-1", nextEventId: "court-2", deadlineId: "deadline-1",
    deadlineEventId: "deadline-event-1", taskId: "task-1", outcome: "Adjourned with directions."
  };
  const records = new Map<string, any>([
    ["court-1", { ...courtEvent, status: "ADJOURNED", outcomeRecord: canonical, participants: [], documents: [] }],
    ["court-2", { ...courtEvent, id: "court-2", status: "SCHEDULED" }],
    ["deadline-event-1", { ...courtEvent, id: "deadline-event-1", eventType: "DEADLINE", editPolicy: "LOCKED" }],
    ["deadline-1", { id: "deadline-1", matterId: "matter-1", title: "File submissions" }],
    ["task-1", { id: "task-1", matterId: "matter-1", title: "Prepare submissions", dependencies: [] }],
  ]);
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async ({ where }: any) => records.get(where.id) ?? null },
      courtOutcomeRecord: { findUnique: async () => canonical },
      deadline: { findFirst: async ({ where }: any) => records.get(where.id) ?? null },
      task: { findFirst: async ({ where }: any) => records.get(where.id) ?? null },
      $transaction: async () => { transactions += 1; throw new Error("must not run"); }
    }
  } as any, {} as any, {} as any, { canViewMatter: async () => true } as any);

  const result = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ADJOURNED", outcome: "Adjourned." });
  assert.equal(result.outcome.id, canonical.id);
  assert.equal(result.replayed, true);
  assert.equal(result.event?.id, "court-1");
  assert.equal(result.nextEvent?.id, "court-2");
  assert.equal(result.deadline?.id, "deadline-1");
  assert.equal(result.deadlineEvent?.id, "deadline-event-1");
  assert.equal(result.task?.id, "task-1");
  assert.equal(transactions, 0);
});

test("court outcome replay retries pending calendar sync with one stable queue job id", async () => {
  const canonical = { id: "outcome-1", eventId: "court-1", outcome: "Adjourned." };
  const pendingEvent = {
    ...courtEvent,
    status: "ADJOURNED",
    syncState: "PENDING",
    outcomeRecord: canonical,
    participants: [],
    documents: [],
  };
  let queueFailure = true;
  const jobIds: string[] = [];
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async ({ include }: any) => include ? pendingEvent : courtEvent },
      courtOutcomeRecord: { findUnique: async () => canonical },
    }
  } as any, {} as any, {
    add: async (_queue: string, _name: string, _data: unknown, options: { jobId?: string }) => {
      jobIds.push(options.jobId || "");
      if (queueFailure) throw new Error("Redis temporarily unavailable");
    }
  } as any, { canViewMatter: async () => true } as any);

  const first = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ADJOURNED", outcome: "Retry." });
  assert.equal(first.replayed, true);
  assert.equal(first.calendarSyncStatus, "RETRY_REQUIRED");

  queueFailure = false;
  const retried = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ADJOURNED", outcome: "Retry." });
  assert.equal(retried.replayed, true);
  assert.equal(retried.calendarSyncStatus, "QUEUED");
  assert.deepEqual(jobIds, ["court-outcome-court-1", "court-outcome-court-1"]);
});

test("court outcome stays saved when its post-commit calendar queue is unavailable", async () => {
  const tx = {
    calendarEvent: {
      update: async () => ({ ...courtEvent, status: "ATTENDED", syncState: "PENDING" }),
    },
    matter: { update: async () => ({}) },
    courtOutcomeRecord: { create: async ({ data }: any) => ({ id: "outcome-committed", ...data }) },
  };
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async () => courtEvent },
      courtOutcomeRecord: { findUnique: async () => null },
      $transaction: async (callback: (transaction: typeof tx) => Promise<unknown>) => callback(tx),
    }
  } as any, { record: async () => undefined } as any, {
    add: async () => { throw new Error("Redis temporarily unavailable"); }
  } as any, { canViewMatter: async () => true } as any);

  const result = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ATTENDED", outcome: "The hearing proceeded." });
  assert.equal(result.outcome.id, "outcome-committed");
  assert.equal(result.replayed, false);
  assert.equal(result.calendarSyncStatus, "RETRY_REQUIRED");
});

test("court outcome concurrent uniqueness race returns the canonical record after its transaction rolls back", async () => {
  const canonical = { id: "outcome-1", eventId: "court-1" };
  let reads = 0;
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async () => courtEvent },
      courtOutcomeRecord: { findUnique: async () => ++reads === 1 ? null : canonical },
      $transaction: async () => { throw new Prisma.PrismaClientKnownRequestError("unique outcome event", { code: "P2002", clientVersion: "test" }); }
    }
  } as any, {} as any, {} as any, { canViewMatter: async () => true } as any);

  const result = await service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ADJOURNED", outcome: "Adjourned." });
  assert.equal(result.outcome.id, canonical.id);
  assert.equal(result.replayed, true);
  assert.equal(result.event?.id, courtEvent.id);
});

test("court outcome rejects a restricted matter before starting a transaction", async () => {
  let transactions = 0;
  const service = new CalendarService({
    client: {
      user: { findFirst: async () => ({ id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] }) },
      calendarEvent: { findFirst: async () => courtEvent },
      $transaction: async () => { transactions += 1; }
    }
  } as any, {} as any, {} as any, { canViewMatter: async () => false } as any);

  await assert.rejects(() => service.completeFromCourtOutcome("firm-1", "actor-1", "court-1", { status: "ADJOURNED", outcome: "Adjourned." }));
  assert.equal(transactions, 0);
});
