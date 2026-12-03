import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import test from "node:test";
import { BadRequestException } from "@nestjs/common";
import { createPrismaClient } from "@kka/database";
import { IntakeService } from "../src/modules/intake/intake.service";
import { MattersService } from "../src/modules/matters/matters.service";
import { NumberingService } from "../src/modules/numbering/numbering.service";
import { AuditService } from "../src/platform/audit/audit.service";
import { RecordAccessService } from "../src/platform/auth/record-access.service";
import type { PrismaService } from "../src/platform/prisma/prisma.service";

const enabled = process.env.RUN_INTAKE_DB_ACCEPTANCE === "1";

test("intake conversion persists canonical records and rejects incomplete or cross-firm assignments", { skip: !enabled, timeout: 60_000 }, async () => {
  const databaseUrl = process.env.DATABASE_URL;
  assert.ok(databaseUrl, "DATABASE_URL is required for isolated intake conversion acceptance");
  const databaseName = new URL(databaseUrl).pathname.slice(1);
  assert.match(databaseName, /(?:_ci|_test)$/, "This test only runs against an isolated CI/test database");

  const prisma = createPrismaClient(databaseUrl);
  await prisma.$connect();
  let firmId: string | undefined;
  let otherFirmId: string | undefined;
  try {
    const nonce = randomUUID();
    const firm = await prisma.firm.create({ data: { name: `Intake conversion acceptance ${nonce}` } });
    firmId = firm.id;
    const otherFirm = await prisma.firm.create({ data: { name: `Other intake firm ${nonce}` } });
    otherFirmId = otherFirm.id;
    const branch = await prisma.branch.create({ data: { firmId, name: "Acceptance branch", code: `I${nonce.slice(0, 8)}` } });
    const otherBranch = await prisma.branch.create({ data: { firmId: otherFirm.id, name: "Other branch", code: `O${nonce.slice(0, 8)}` } });
    const partnerRole = await prisma.role.create({ data: { firmId, key: "managing_partner", name: "Managing Partner" } });
    const advocateRole = await prisma.role.create({ data: { firmId, key: "advocate", name: "Advocate" } });
    const partner = await prisma.user.create({ data: {
      firmId, email: `partner-${nonce}@example.test`, fullName: "Acceptance Partner", status: "ACTIVE"
    } });
    const advocate = await prisma.user.create({ data: {
      firmId, email: `advocate-${nonce}@example.test`, fullName: "Acceptance Advocate", status: "ACTIVE"
    } });
    const outsideUser = await prisma.user.create({ data: {
      firmId: otherFirm.id, email: `outside-${nonce}@example.test`, fullName: "Outside Advocate", status: "ACTIVE"
    } });
    await prisma.userRole.createMany({ data: [
      { userId: partner.id, roleId: partnerRole.id },
      { userId: advocate.id, roleId: advocateRole.id },
    ] });

    const prismaService = { client: prisma } as unknown as PrismaService;
    const audit = new AuditService(prismaService);
    const numbering = new NumberingService(prismaService);
    const matters = new MattersService(prismaService, audit, numbering, new RecordAccessService(prismaService));
    const intake = new IntakeService(prismaService, audit, numbering, {} as any, matters);
    const created = await intake.create(firmId, advocate.id, {
      clientName: `Acceptance Client ${nonce}`,
      phone: "+254700123456",
      nationalId: `ID-${nonce}`,
      practiceArea: "Personal Injury",
      incidentDate: new Date("2026-11-01T00:00:00.000Z").toISOString(),
      briefDescription: "Synthetic intake conversion acceptance fixture.",
      parties: [{ name: `Acceptance Defendant ${nonce}`, role: "DEFENDANT", idOrRegNumber: `REG-${nonce}` }],
    });
    const conflict = await intake.runConflictSearch(firmId, advocate.id, created.id);
    assert.equal(conflict.status, "CLEAR");
    await intake.upsertKyc(firmId, advocate.id, created.id, {
      idDocumentType: "NATIONAL_ID", idNumber: `ID-${nonce}`, idVerified: true, kycDocumentIds: [],
      warrantToActSigned: true, retainerAgreementSigned: true, retainerDepositPaid: false, termsAccepted: true,
    });

    const options = {
      supervisingUserId: partner.id,
      originatingBranchId: branch.id,
      responsibleBranchId: branch.id,
      stageOwnerId: advocate.id,
    };
    await assert.rejects(() => intake.convert(firmId!, advocate.id, created.id, options), BadRequestException, "partner decision is required");
    await intake.setKycApproval(firmId, partner.id, created.id, "APPROVED");
    await assert.rejects(
      () => intake.convert(firmId!, advocate.id, created.id, { ...options, supervisingUserId: advocate.id }),
      BadRequestException,
      "supervisor must be a partner",
    );
    await assert.rejects(
      () => intake.convert(firmId!, advocate.id, created.id, { ...options, responsibleBranchId: otherBranch.id }),
      BadRequestException,
      "branch must belong to the intake firm",
    );
    await assert.rejects(
      () => intake.convert(firmId!, advocate.id, created.id, { ...options, stageOwnerId: outsideUser.id }),
      BadRequestException,
      "assignee must belong to the intake firm",
    );

    const matter = await intake.convert(firmId, advocate.id, created.id, options);
    const retry = await intake.convert(firmId, advocate.id, created.id, options);
    assert.equal(retry.id, matter.id, "retry returns the same canonical matter");
    assert.match(matter.internalReference, /\/PI\/\d{4}\/\d{5}$/);
    const persisted = await prisma.intake.findUniqueOrThrow({
      where: { id: created.id },
      include: { client: true, parties: true },
    });
    assert.equal(persisted.disposition, "CONVERTED");
    assert.equal(persisted.convertedMatterId, matter.id);
    assert.equal(persisted.client?.email, null, "no placeholder email is created");
    assert.equal(persisted.parties.length, 1);
    assert.equal(await prisma.matter.count({ where: { firmId, id: matter.id } }), 1);
    assert.equal(await prisma.matterParty.count({ where: { matterId: matter.id } }), 1);
    assert.equal(await prisma.communicationChannel.count({ where: { firmId, matterId: matter.id, private: true } }), 1);
    assert.equal(await prisma.auditEvent.count({ where: { firmId, entityId: created.id, action: "intake.converted" } }), 1);
  } finally {
    const fixtureFirmIds = [firmId, otherFirmId].filter((id): id is string => Boolean(id));
    if (fixtureFirmIds.length) {
      await prisma.auditEvent.deleteMany({ where: { firmId: { in: fixtureFirmIds } } });
      await prisma.numberSequence.deleteMany({ where: { firmId: { in: fixtureFirmIds } } });
      await prisma.firm.deleteMany({ where: { id: { in: fixtureFirmIds } } });
    }
    await prisma.$disconnect();
  }
});
