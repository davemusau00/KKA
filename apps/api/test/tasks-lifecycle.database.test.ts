import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { TasksService } from "../src/modules/tasks/tasks.service";
import { NotificationsService } from "../src/modules/notifications/notifications.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

const enabled = process.env.RUN_TASKS_DB_ACCEPTANCE === "1";

test("task lifecycle persists server-confirmed fields and enforces dependencies, cycles, and authorization", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for isolated task acceptance");
  assert.match(new URL(databaseUrl).pathname.slice(1), /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  let firmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Task lifecycle acceptance ${nonce}` } });
    firmId = firm.id;
    const taskRole = await prisma.role.create({ data: { firmId, key: "task_acceptance", name: "Task Acceptance" } });
    const actorRecord = await prisma.user.create({ data: {
      firmId, email: `task-actor-${nonce}@example.test`, fullName: "Task Acceptance Actor", status: "ACTIVE"
    } });
    const assignee = await prisma.user.create({ data: {
      firmId, email: `task-assignee-${nonce}@example.test`, fullName: "Task Acceptance Assignee", status: "ACTIVE"
    } });
    const taskPermissions = ["task.create", "task.view", "task.edit", "task.complete"];
    await prisma.permission.createMany({ data: taskPermissions.map((key) => ({ key, category: "Tasks" })), skipDuplicates: true });
    const permissionRows = await prisma.permission.findMany({ where: { key: { in: taskPermissions } }, select: { id: true } });
    await prisma.rolePermission.createMany({ data: permissionRows.map(({ id }) => ({ roleId: taskRole.id, permissionId: id })) });
    await prisma.userRole.create({ data: { userId: actorRecord.id, roleId: taskRole.id } });
    const prismaService = { client: prisma } as unknown as PrismaService;
    const access = new RecordAccessService(prismaService);
    const notifications = new NotificationsService(prismaService, { add: async () => undefined } as any, { emitToUser: () => undefined } as any, access);
    const tasks = new TasksService(prismaService, new AuditService(prismaService), access, notifications);
    const dueAt = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const prerequisite = await tasks.create(firmId, actorRecord.id, {
      title: "Verify task lifecycle prerequisite", assignedToId: assignee.id, dueAt
    });
    const task = await tasks.create(firmId, actorRecord.id, {
      title: "Prepare filed response", description: "Prepare evidence-backed filing",
      assignedToId: assignee.id, matterId: undefined, stageNumber: 4, priority: "HIGH",
      startAt: new Date().toISOString(), dueAt,
      officialDeadlineAt: new Date(Date.now() + 7 * 86_400_000).toISOString(),
      dependencyIds: [prerequisite.id]
    });

    assert.equal(task.stageNumber, 4);
    assert.equal(task.dependencies.length, 1);
    assert.equal(task.dependencies[0]?.dependsOnId, prerequisite.id);
    assert.equal(task.status, "TODO");
    const assignmentNotice = await prisma.notification.findFirst({
      where: { recipientUserId: assignee.id, category: "ASSIGNMENT", message: { contains: task.title } },
      include: { deliveries: true }
    });
    assert.ok(assignmentNotice, "task assignment creates an in-app notification for its active assignee");
    assert.equal(assignmentNotice.deliveries[0]?.channel, "IN_APP");

    await assert.rejects(
      () => tasks.setStatus(firmId!, actorRecord.id, task.id, { status: "IN_PROGRESS" }),
      BadRequestException,
      "incomplete dependencies block starting work in the database",
    );
    await assert.rejects(
      () => tasks.setStatus(firmId!, actorRecord.id, task.id, { status: "COMPLETED", force: true, forceReason: "Unauthorized bypass" }),
      ForbiddenException,
      "a task edit permission alone cannot bypass dependencies",
    );

    const updated = await tasks.update(firmId, actorRecord.id, task.id, {
      title: "Prepare and file response", priority: "CRITICAL"
    });
    assert.equal(updated.title, "Prepare and file response");
    assert.equal(updated.priority, "CRITICAL");
    await assert.rejects(
      () => tasks.update(firmId!, actorRecord.id, prerequisite.id, { dependencyIds: [task.id] }),
      BadRequestException,
      "a dependency cycle is rejected before persistence",
    );

    await tasks.setStatus(firmId, actorRecord.id, prerequisite.id, { status: "COMPLETED" });
    const started = await tasks.setStatus(firmId, actorRecord.id, task.id, { status: "IN_PROGRESS" });
    assert.equal(started.status, "IN_PROGRESS");
    const persisted = await prisma.task.findUnique({ where: { id: task.id }, include: { dependencies: true } });
    assert.equal(persisted?.title, "Prepare and file response");
    assert.equal(persisted?.stageNumber, 4);
    assert.equal(persisted?.dependencies.length, 1);
  } finally {
    if (firmId) {
      const users = await prisma.user.findMany({ where: { firmId }, select: { id: true } });
      await prisma.notification.deleteMany({ where: { recipientUserId: { in: users.map(({ id }) => id) } } });
      await prisma.task.deleteMany({ where: { createdBy: { firmId } } });
      await prisma.firm.delete({ where: { id: firmId } });
    }
    await prisma.$disconnect();
  }
});
