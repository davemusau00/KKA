import test from "node:test";
import assert from "node:assert/strict";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { MattersService } from "../src/modules/matters/matters.service";
import type { RequestUser } from "../src/platform/auth/auth.types";

const actor: RequestUser = {
  id: "actor-1",
  firmId: "firm-1",
  email: "actor@example.test",
  fullName: "Matter Advocate",
  homeBranchId: "branch-1",
  roleKeys: ["advocate"],
  permissions: ["matter.view", "matter.edit", "matter.stage_advance"],
};
const scope = { firmId: actor.firmId, OR: [{ accesses: { none: {} } }, { accesses: { some: { userId: actor.id } } }] };
const access = { matterWhere: async () => scope };

function matterFixture(overrides: Record<string, unknown> = {}) {
  return {
    id: "matter-1",
    firmId: actor.firmId,
    currentStageId: 1,
    currentStageOwnerId: actor.id,
    supervisingUserId: "partner-1",
    status: "ACTIVE",
    updatedAt: new Date("2026-12-03T10:00:00.000Z"),
    workflowVersion: { stages: [
      { id: "stage-1", stageNumber: 1, code: "INTAKE", name: "Intake", allowedNextStageCodes: ["REVIEW"], requiredTaskTitles: [], requiredDocumentTypes: [], checklistItems: [], requiresApproval: false, autoCreateTasks: [] },
      { id: "stage-2", stageNumber: 2, code: "REVIEW", name: "Review", allowedNextStageCodes: [], requiredTaskTitles: [], requiredDocumentTypes: [], checklistItems: [], requiresApproval: false, autoCreateTasks: [] },
      { id: "stage-3", stageNumber: 3, code: "FILING", name: "Filing", allowedNextStageCodes: [], requiredTaskTitles: [], requiredDocumentTypes: [], checklistItems: [], requiresApproval: false, autoCreateTasks: [] },
    ] },
    tasks: [],
    documents: [],
    stageInstances: [{ checklist: [] }],
    ...overrides,
  };
}

test("server stage validation blocks a skipped stage even when the client asks for it", async () => {
  const matter = matterFixture();
  const service = new MattersService({ client: {
    matter: { findFirst: async () => matter },
    approvalRequest: { findFirst: async () => null },
  } } as any, {} as any, {} as any, access as any);

  const result = await service.validateTransition(actor, matter.id, 3);
  assert.equal(result.canAdvance, false);
  assert.ok(result.blockers.some((blocker) => blocker.type === "transition"));
});

test("server stage validation checks actual tasks, versioned documents, and checklist records", async () => {
  const matter = matterFixture({
    workflowVersion: { stages: [
      { id: "stage-1", stageNumber: 1, code: "INTAKE", name: "Intake", allowedNextStageCodes: ["REVIEW"], requiredTaskTitles: ["Verify identity"], requiredDocumentTypes: ["IDENTITY"], checklistItems: [], requiresApproval: false, autoCreateTasks: [] },
      { id: "stage-2", stageNumber: 2, code: "REVIEW", name: "Review", allowedNextStageCodes: [], requiredTaskTitles: [], requiredDocumentTypes: [], checklistItems: [], requiresApproval: false, autoCreateTasks: [] },
    ] },
    tasks: [{ id: "task-1", title: "Verify identity", stageNumber: 1, status: "TODO" }],
    documents: [{ id: "document-1", documentType: "IDENTITY", currentVersion: null }],
    stageInstances: [{ checklist: [{ id: "check-1", completed: false }] }],
  });
  const service = new MattersService({ client: {
    matter: { findFirst: async () => matter },
    approvalRequest: { findFirst: async () => null },
  } } as any, {} as any, {} as any, access as any);

  const result = await service.validateTransition(actor, matter.id, 2);
  assert.equal(result.canAdvance, false);
  assert.ok(result.blockers.some((blocker) => blocker.type === "tasks"));
  assert.ok(result.blockers.some((blocker) => blocker.type === "required_tasks"));
  assert.ok(result.blockers.some((blocker) => blocker.type === "documents"));
  assert.ok(result.blockers.some((blocker) => blocker.type === "checklist"));
});

test("stage transition rejects an owner who is not active in the same firm before writing", async () => {
  const matter = matterFixture();
  let writes = 0;
  const tx = {
    matter: { findFirst: async () => matter, updateMany: async () => { writes += 1; return { count: 1 }; } },
    approvalRequest: { findFirst: async () => null },
    user: { findFirst: async () => null },
    matterStageInstance: { findFirst: async () => null, create: async () => { writes += 1; return { id: "instance-1" }; } },
    stageHandoff: { create: async () => { writes += 1; return { id: "handoff-1" }; } },
    task: { create: async () => { writes += 1; return {}; } },
  };
  const service = new MattersService({ client: {
    matter: { findFirst: async () => ({ id: matter.id }) },
    $transaction: async (work: (client: unknown) => Promise<unknown>) => work(tx),
  } } as any, {} as any, {} as any, access as any);

  await assert.rejects(
    () => service.transition(actor, matter.id, { toStageNumber: 2, expectedCurrentStageId: 1, newOwnerUserId: "outside-user", handoffNotes: "Verified handoff notes", override: false }),
    (error: unknown) => error instanceof BadRequestException,
  );
  assert.equal(writes, 0);
});

test("only a partner may record a reasoned override of server blockers", async () => {
  const matter = matterFixture({ tasks: [{ id: "task-1", title: "Outstanding", stageNumber: 1, status: "TODO" }] });
  const tx = {
    matter: { findFirst: async () => matter },
    approvalRequest: { findFirst: async () => null },
    user: { findFirst: async () => ({ id: "owner-1" }) },
  };
  const service = new MattersService({ client: {
    matter: { findFirst: async () => ({ id: matter.id }) },
    $transaction: async (work: (client: unknown) => Promise<unknown>) => work(tx),
  } } as any, {} as any, {} as any, access as any);

  await assert.rejects(
    () => service.transition(actor, matter.id, { toStageNumber: 2, expectedCurrentStageId: 1, newOwnerUserId: "owner-1", handoffNotes: "Reviewed outstanding work", override: true, overrideReason: "Urgent filing direction" }),
    (error: unknown) => error instanceof ForbiddenException,
  );
});
