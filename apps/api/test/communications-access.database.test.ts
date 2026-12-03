import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { NotFoundException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { CommunicationsService } from "../src/modules/communications/communications.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { AuditService } from "../src/platform/audit/audit.service";
import type { PrismaService } from "../src/platform/prisma/prisma.service";
import type { RealtimeGateway } from "../src/platform/realtime/realtime.gateway";
import type { NotificationsService } from "../src/modules/notifications/notifications.service";
import type { RequestUser } from "../src/platform/auth/auth.types";

const enabled = process.env.RUN_COMMUNICATIONS_DB_ACCEPTANCE === "1";

test("communications visibility enforces firm, matter, membership, assignment, and revoked access in PostgreSQL", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for the isolated database acceptance test");
  const databaseName = new URL(databaseUrl).pathname.slice(1);
  assert.match(databaseName, /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  try {
    await prisma.$transaction(async (tx) => {
      const nonce = randomUUID();
      const firmId = `comms-firm-${nonce}`;
      const otherFirmId = `comms-other-${nonce}`;
      const firm = await tx.firm.create({ data: { id: firmId, name: `Communications acceptance ${nonce}` } });
      const otherFirmRecord = await tx.firm.create({ data: { id: otherFirmId, name: `Other firm ${nonce}` } });
      const branch = await tx.branch.create({ data: { firmId, name: "Acceptance branch", code: `C${nonce.slice(0, 8)}` } });
      const createUser = (ownerFirmId: string, prefix: string) => tx.user.create({
        data: { firmId: ownerFirmId, email: `${prefix}-${nonce}@example.test`, fullName: `${prefix} ${nonce}`, status: "ACTIVE" }
      });
      const allowedUser = await createUser(firm.id, "allowed");
      const deniedUser = await createUser(firm.id, "denied");
      const retainedUser = await createUser(firm.id, "retained");
      const assignedUser = await createUser(firm.id, "assigned");
      const otherFirmUser = await createUser(otherFirmRecord.id, "other-firm");
      const client = await tx.client.create({ data: { firmId, displayName: `Test client ${nonce}` } });

      const restrictedMatter = await tx.matter.create({ data: {
        firmId,
        clientId: client.id,
        internalReference: `COMMS/${nonce}/1`,
        title: "Restricted communications acceptance matter",
        practiceArea: "TEST",
        matterType: "TEST",
        originatingBranchId: branch.id,
        responsibleBranchId: branch.id,
        supervisingUserId: allowedUser.id
      } });
      const assignedMatter = await tx.matter.create({ data: {
        firmId,
        clientId: client.id,
        internalReference: `COMMS/${nonce}/2`,
        title: "Assignment communications acceptance matter",
        practiceArea: "TEST",
        matterType: "TEST",
        originatingBranchId: branch.id,
        responsibleBranchId: branch.id,
        supervisingUserId: allowedUser.id
      } });
      await tx.matterAccess.createMany({ data: [
        { matterId: restrictedMatter.id, userId: allowedUser.id, access: "VIEW" },
        { matterId: restrictedMatter.id, userId: retainedUser.id, access: "VIEW" }
      ] });
      await tx.matterAssignment.createMany({ data: [
        { matterId: restrictedMatter.id, userId: deniedUser.id, roleKey: "ADVOCATE" },
        { matterId: assignedMatter.id, userId: assignedUser.id, roleKey: "ADVOCATE" }
      ] });

      const createChannel = (ownerFirmId: string, channelKey: string, name: string, matterId: string | null, isPrivate: boolean) => tx.communicationChannel.create({
        data: { firmId: ownerFirmId, channelKey, name, type: matterId ? "MATTER" : "GENERAL", matterId, private: isPrivate }
      });
      const firmPublic = await createChannel(firmId, `public-${nonce}`, "Firm public", null, false);
      const firmPrivate = await createChannel(firmId, `private-${nonce}`, "Firm private", null, true);
      const matterPublic = await createChannel(firmId, `matter-public-${nonce}`, "Restricted matter public", restrictedMatter.id, false);
      const matterMember = await createChannel(firmId, `matter-member-${nonce}`, "Restricted matter member", restrictedMatter.id, true);
      const matterAssigned = await createChannel(firmId, `matter-assigned-${nonce}`, "Restricted matter assignment", restrictedMatter.id, true);
      const openMatterAssigned = await createChannel(firmId, `open-matter-assigned-${nonce}`, "Open matter assignment", assignedMatter.id, true);
      const otherFirmPublic = await createChannel(otherFirmId, `other-public-${nonce}`, "Other firm public", null, false);
      await tx.channelMembership.createMany({ data: [
        { channelId: firmPrivate.id, userId: allowedUser.id },
        { channelId: matterMember.id, userId: deniedUser.id }
      ] });

      const requestUser = (user: typeof allowedUser): RequestUser => ({
        id: user.id,
        firmId: user.firmId,
        email: user.email,
        fullName: user.fullName,
        homeBranchId: user.homeBranchId,
        roleKeys: [],
        permissions: ["module.comms"]
      });
      const serviceFor = (user: RequestUser) => {
        const prismaService = { client: tx } as unknown as PrismaService;
        const access = new RecordAccessService(prismaService);
        return new CommunicationsService(prismaService, {} as AuditService, { emitToChannel: () => undefined } as unknown as RealtimeGateway, access, {} as NotificationsService);
      };

      const allowed = requestUser(allowedUser);
      const denied = requestUser(deniedUser);
      const assigned = requestUser(assignedUser);
      const otherFirmActor = requestUser(otherFirmUser);
      const allowedChannels = await serviceFor(allowed).listChannels(allowed);
      assert.deepEqual(new Set(allowedChannels.map(({ id }) => id)), new Set([firmPublic.id, firmPrivate.id, matterPublic.id]));

      const deniedChannels = await serviceFor(denied).listChannels(denied);
      assert.deepEqual(deniedChannels.map(({ id }) => id), [firmPublic.id], "channel membership or assignment cannot bypass restricted matter access");
      await assert.rejects(() => serviceFor(denied).messages(denied, matterPublic.id), NotFoundException);
      await assert.rejects(() => serviceFor(denied).joinRealtimeChannel(denied, matterPublic.id), NotFoundException);
      const messageCount = await tx.channelMessage.count({ where: { channelId: matterPublic.id } });
      await assert.rejects(() => serviceFor(denied).send(denied, matterPublic.id, { text: "must not persist" }), NotFoundException);
      assert.equal(await tx.channelMessage.count({ where: { channelId: matterPublic.id } }), messageCount);

      const assignedChannels = await serviceFor(assigned).listChannels(assigned);
      assert.deepEqual(new Set(assignedChannels.map(({ id }) => id)), new Set([firmPublic.id, openMatterAssigned.id]));
      assert.deepEqual((await serviceFor(otherFirmActor).listChannels(otherFirmActor)).map(({ id }) => id), [otherFirmPublic.id]);

      await tx.matterAccess.deleteMany({ where: { matterId: restrictedMatter.id, userId: allowedUser.id } });
      const afterRevocation = await serviceFor(allowed).listChannels(allowed);
      assert.deepEqual(new Set(afterRevocation.map(({ id }) => id)), new Set([firmPublic.id, firmPrivate.id]), "revoked matter access is absent while another explicit grant keeps the matter restricted");
      await assert.rejects(() => serviceFor(allowed).messages(allowed, matterPublic.id), NotFoundException);

      throw new TransactionRollback();
    });
    assert.fail("fixture transaction should always roll back");
  } catch (error) {
    if (!(error instanceof TransactionRollback)) throw error;
  } finally {
    await prisma.$disconnect();
  }
});

class TransactionRollback extends Error {}
