import test from "node:test";
import assert from "node:assert/strict";
import { BadRequestException, NotFoundException } from "@nestjs/common";
import { IntakeService } from "../src/modules/intake/intake.service";

function makeService(options: {
  intake?: Record<string, unknown> | null;
  kyc?: Record<string, unknown> | null;
  conflict?: Record<string, unknown> | null;
  actorRole?: string;
} = {}) {
  const calls = { kycCreate: [] as unknown[], kycUpdate: [] as unknown[], conflictUpdate: [] as unknown[] };
  const intake = options.intake === undefined
    ? { id: "intake-1", firmId: "firm-1", disposition: "NEW", convertedMatterId: null }
    : options.intake;
  const kyc = options.kyc ?? null;
  const conflict = options.conflict ?? null;
  const prisma = { client: {
    user: { findFirst: async () => ({ roles: [{ role: { key: options.actorRole ?? "managing_partner" } }] }) },
    intake: {
      findFirst: async () => intake,
      update: async ({ data }: { data: Record<string, unknown> }) => ({ ...intake, ...data }),
    },
    kycRecord: {
      findFirst: async () => kyc,
      create: async ({ data }: { data: Record<string, unknown> }) => { calls.kycCreate.push(data); return { id: "kyc-1", ...data }; },
      update: async ({ data }: { data: Record<string, unknown> }) => { calls.kycUpdate.push(data); return { id: "kyc-1", ...data }; },
    },
    conflictCheck: {
      findFirst: async () => conflict,
      update: async ({ data }: { data: Record<string, unknown> }) => { calls.conflictUpdate.push(data); return { ...conflict, ...data }; },
    },
  } };
  const service = new IntakeService(prisma as any, { record: async () => undefined } as any, {} as any, {} as any, {} as any);
  return { service, calls };
}

test("saving KYC invalidates an earlier partner approval", async () => {
  const { service, calls } = makeService({
    kyc: { id: "kyc-1", intakeId: "intake-1", partnerApproval: "APPROVED" },
  });
  await service.upsertKyc("firm-1", "staff-1", "intake-1", {
    idDocumentType: "NATIONAL_ID", idNumber: "A123", idVerified: true, kycDocumentIds: [],
    warrantToActSigned: true, retainerAgreementSigned: true, retainerDepositPaid: false, termsAccepted: true,
  });
  assert.equal(calls.kycUpdate.length, 1);
  assert.equal((calls.kycUpdate[0] as any).partnerApproval, "PENDING");
  assert.equal((calls.kycUpdate[0] as any).approvedByUserId, null);
  assert.equal((calls.kycUpdate[0] as any).approvedAt, null);
});

test("partner approval requires completed identity, authority, retainer and terms", async () => {
  let updates = 0;
  const { service, calls } = makeService({
    kyc: { id: "kyc-1", intakeId: "intake-1", idVerified: true, warrantToActSigned: false, retainerAgreementSigned: true, termsAccepted: true },
  });
  await assert.rejects(
    () => service.setKycApproval("firm-1", "partner-1", "intake-1", "APPROVED"),
    (error: unknown) => error instanceof BadRequestException,
  );
  updates += calls.kycUpdate.length;
  assert.equal(updates, 0);
});

test("a staff member without partner role cannot record an intake decision", async () => {
  const { service } = makeService({
    actorRole: "advocate",
    kyc: { id: "kyc-1", intakeId: "intake-1", idVerified: true, warrantToActSigned: true, retainerAgreementSigned: true, termsAccepted: true },
  });
  await assert.rejects(
    () => service.setKycApproval("firm-1", "advocate-1", "intake-1", "APPROVED"),
    /Only an active managing partner or senior partner/,
  );
});

test("KYC approval records the deciding partner and rejection requires a reason", async () => {
  const complete = {
    id: "kyc-1", intakeId: "intake-1", idVerified: true, warrantToActSigned: true,
    retainerAgreementSigned: true, termsAccepted: true,
  };
  const { service, calls } = makeService({ kyc: complete });
  await assert.rejects(
    () => service.setKycApproval("firm-1", "partner-1", "intake-1", "REJECTED"),
    (error: unknown) => error instanceof BadRequestException,
  );
  const approved = await service.setKycApproval("firm-1", "partner-1", "intake-1", "APPROVED");
  assert.equal((calls.kycUpdate[0] as any).partnerApproval, "APPROVED");
  assert.equal((calls.kycUpdate[0] as any).approvedByUserId, "partner-1");
  assert.ok((approved as any).approvedAt);
});

test("conflict override cannot turn a clear result into an approval override", async () => {
  const { service, calls } = makeService({
    conflict: { id: "conflict-1", intakeId: "intake-1", status: "CLEAR" },
  });
  await assert.rejects(
    () => service.clearConflict("firm-1", "partner-1", "intake-1", "Reviewed"),
    (error: unknown) => error instanceof BadRequestException,
  );
  assert.equal(calls.conflictUpdate.length, 0);
});

test("conflict clearance is firm scoped before looking up the latest check", async () => {
  const { service, calls } = makeService({ intake: null });
  await assert.rejects(
    () => service.clearConflict("other-firm", "partner-1", "intake-1", "Reviewed"),
    (error: unknown) => error instanceof NotFoundException,
  );
  assert.equal(calls.conflictUpdate.length, 0);
});
