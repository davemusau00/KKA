import test from "node:test";
import assert from "node:assert/strict";
import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { TasksService } from "../src/modules/tasks/tasks.service";

const actor = { id: "actor-1", firmId: "firm-1", status: "ACTIVE", email: "actor@example.test", fullName: "Actor", homeBranchId: null, roles: [] };
const restrictedTask = { id: "task-1", matterId: "matter-restricted", status: "TODO", dependencies: [] };
const standardRole = [{ role: { firmId: "firm-1", key: "advocate", active: true, permissions: ["task.edit", "task.complete"].map((key) => ({ permission: { key } })) } }];

function service(canViewMatter: boolean | ((user: any) => boolean), client: Record<string, unknown>, memberships: unknown[] = standardRole) {
  return new TasksService({ client: { user: { findFirst: async () => ({ ...actor, roles: memberships }) }, ...client } } as any, { record: async () => undefined } as any, {
    canViewMatter: async (user: any) => typeof canViewMatter === "function" ? canViewMatter(user) : canViewMatter,
    matterWhere: async () => ({ firmId: "firm-1" })
  } as any, { create: async () => null } as any);
}

test("task creation rejects a restricted matter before assignee or task persistence", async () => {
  let assigneeReads = 0;
  let creates = 0;
  const tasks = service(false, {
    user: { findFirst: async () => { assigneeReads += 1; return actor; } },
    task: { create: async () => { creates += 1; return {}; } }
  });

  await assert.rejects(
    () => tasks.create("firm-1", "actor-1", { matterId: "matter-restricted", title: "Restricted task", assignedToId: "actor-1", dueAt: "2026-09-30T10:00:00.000Z" }),
    (error: unknown) => error instanceof NotFoundException
  );
  assert.equal(assigneeReads, 1);
  assert.equal(creates, 0);
});

test("task status, update, and archive reject restricted matter tasks before mutation", async () => {
  let updates = 0;
  const tasks = service(false, {
    task: {
      findFirst: async () => restrictedTask,
      update: async () => { updates += 1; return restrictedTask; }
    }
  });

  for (const operation of [
    () => tasks.get("firm-1", "task-1", actor as any),
    () => tasks.setStatus("firm-1", "actor-1", "task-1", { status: "COMPLETED" }),
    () => tasks.update("firm-1", "actor-1", "task-1", { title: "Changed" }),
    () => tasks.archive("firm-1", "actor-1", "task-1")
  ]) {
    await assert.rejects(operation, (error: unknown) => error instanceof NotFoundException);
  }
  assert.equal(updates, 0);
});

test("task creation rejects dependencies outside the accessible matter before creating a task", async () => {
  let creates = 0;
  const tasks = service(true, {
    task: {
      findMany: async () => [{ id: "dependency-visible" }],
      create: async () => { creates += 1; return {}; }
    }
  });

  await assert.rejects(
    () => tasks.create("firm-1", "actor-1", {
      matterId: "matter-visible", title: "Task with inaccessible dependency", assignedToId: "actor-1",
      dueAt: "2026-09-30T10:00:00.000Z", dependencyIds: ["dependency-visible", "dependency-restricted"]
    }),
    /dependencies are inaccessible/
  );
  assert.equal(creates, 0);
});

test("task creation rejects an assignee who cannot access the selected matter", async () => {
  let accessChecks = 0;
  let creates = 0;
  const assignee = { ...actor, id: "assignee-1", email: "assignee@example.test", roles: [] };
  const tasks = service(() => ++accessChecks === 1, {
    user: { findFirst: async ({ where }: any) => where.id === "actor-1" ? actor : assignee },
    task: { create: async () => { creates += 1; return {}; } }
  });

  await assert.rejects(
    () => tasks.create("firm-1", "actor-1", {
      matterId: "matter-restricted-for-assignee", title: "Assign matter work", assignedToId: assignee.id,
      dueAt: "2026-12-10T10:00:00.000Z"
    }),
    (error: unknown) => error instanceof NotFoundException
  );
  assert.equal(accessChecks, 2);
  assert.equal(creates, 0);
});

test("task creation rejects an inactive or cross-firm reviewer before persistence", async () => {
  let creates = 0;
  const tasks = service(true, {
    user: { findFirst: async ({ where }: any) => where.id === "outside-reviewer" ? null : { ...actor, roles: standardRole } },
    task: { create: async () => { creates += 1; return {}; } }
  });

  await assert.rejects(
    () => tasks.create("firm-1", "actor-1", {
      title: "Reviewed task", assignedToId: "actor-1", reviewerId: "outside-reviewer",
      dueAt: "2026-12-10T10:00:00.000Z"
    }),
    (error: unknown) => error instanceof BadRequestException && error.message.includes("reviewers")
  );
  assert.equal(creates, 0);
});

test("task start and completion reject incomplete dependencies at the API boundary", async () => {
  const tasks = service(true, {
    task: {
      findFirst: async () => ({
        id: "task-1", matterId: null, status: "TODO",
        dependencies: [{ dependsOn: { id: "task-0", title: "Prerequisite", status: "TODO" } }]
      }),
      update: async () => { throw new Error("A blocked task must not be updated"); }
    }
  });

  for (const status of ["IN_PROGRESS", "COMPLETED"]) {
    await assert.rejects(
      () => tasks.setStatus("firm-1", "actor-1", "task-1", { status }),
      (error: unknown) => error instanceof BadRequestException
    );
  }
});

test("task dependency override requires its dedicated permission and a written reason", async () => {
  let updates = 0;
  const taskRow = { id: "task-1", matterId: null, status: "TODO", dependencies: [{ dependsOn: { id: "task-0", title: "Prerequisite", status: "TODO" } }] };
  const denied = service(true, { task: { findFirst: async () => taskRow, update: async () => { updates += 1; return taskRow; } } });
  await assert.rejects(
    () => denied.setStatus("firm-1", "actor-1", "task-1", { status: "COMPLETED", force: true, forceReason: "Urgent" }),
    (error: unknown) => error instanceof ForbiddenException
  );

  const partnerRole = [{
    role: {
      firmId: "firm-1", key: "managing_partner", active: true,
      permissions: ["task.edit", "task.complete", "task.override_dependency"].map((key) => ({ permission: { key } }))
    }
  }];
  const authorized = service(true, { task: { findFirst: async () => taskRow, update: async () => { updates += 1; return { ...taskRow, status: "COMPLETED" }; } } }, partnerRole);
  await assert.rejects(
    () => authorized.setStatus("firm-1", "actor-1", "task-1", { status: "COMPLETED", force: true }),
    (error: unknown) => error instanceof BadRequestException
  );
  const updated = await authorized.setStatus("firm-1", "actor-1", "task-1", { status: "COMPLETED", force: true, forceReason: "Court filing deadline requires immediate work" });
  assert.equal(updated.status, "COMPLETED");
  assert.equal(updates, 1);
});

test("task update rejects a dependency cycle before persistence", async () => {
  let transactionStarted = false;
  let query = 0;
  const tasks = service(true, {
    task: {
      findFirst: async () => ({ id: "task-1", matterId: null, dependencies: [] }),
      findMany: async () => {
        query += 1;
        if (query === 1) return [{ id: "dependency-1" }];
        return [{ id: "dependency-1", dependencies: [{ dependsOnId: "task-1" }] }];
      }
    },
    $transaction: async () => { transactionStarted = true; }
  });

  await assert.rejects(
    () => tasks.update("firm-1", "actor-1", "task-1", { dependencyIds: ["dependency-1"] }),
    (error: unknown) => error instanceof BadRequestException
  );
  assert.equal(transactionStarted, false);
});

test("task completion permission works without task metadata edit permission", async () => {
  const completeOnlyRole = [{ role: {
    firmId: "firm-1", key: "court_clerk", active: true,
    permissions: [{ permission: { key: "task.complete" } }]
  } }];
  const row = { id: "task-1", matterId: null, status: "TODO", dependencies: [] };
  const tasks = service(true, {
    task: {
      findFirst: async () => row,
      update: async () => ({ ...row, status: "COMPLETED" })
    }
  }, completeOnlyRole);

  await assert.rejects(
    () => tasks.setStatus("firm-1", "actor-1", "task-1", { status: "IN_PROGRESS" }),
    (error: unknown) => error instanceof ForbiddenException
  );
  const completed = await tasks.setStatus("firm-1", "actor-1", "task-1", { status: "COMPLETED" });
  assert.equal(completed.status, "COMPLETED");
});

test("an existing official task deadline cannot be silently edited", async () => {
  let updates = 0;
  const task = { id: "task-1", matterId: null, officialDeadlineAt: new Date("2026-12-15T10:00:00.000Z"), dependencies: [] };
  const tasks = service(true, {
    task: { findFirst: async () => task, update: async () => { updates += 1; return task; } },
    $transaction: async () => { updates += 1; }
  });

  await assert.rejects(
    () => tasks.update("firm-1", "actor-1", task.id, { officialDeadlineAt: "2026-12-16T10:00:00.000Z" }),
    (error: unknown) => error instanceof BadRequestException && error.message.includes("controlled deadline revision workflow")
  );
  assert.equal(updates, 0);
});
