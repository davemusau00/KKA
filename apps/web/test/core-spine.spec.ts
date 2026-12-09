import { expect, request, type APIRequestContext, test } from '@playwright/test';
import { signInSeedAdmin } from './fixtures/auth';

const apiBase = (process.env.TEST_API_URL || 'http://localhost:3015/api/v1').replace(/\/$/, '');
const webBase = process.env.TEST_WEB_URL || 'http://localhost:5173';

async function postJson(client: APIRequestContext, path: string, data: unknown) {
  const csrfResponse = await client.get(`${apiBase}/auth/csrf`, { timeout: 15_000 });
  expect(csrfResponse.ok()).toBeTruthy();
  const { token } = await csrfResponse.json() as { token: string };
  return client.post(`${apiBase}${path}`, {
    headers: { 'X-CSRF-Token': token },
    data,
    timeout: 15_000,
  });
}

async function createApiSession(email: string, password: string) {
  const client = await request.newContext();
  const csrfResponse = await client.get(`${apiBase}/auth/csrf`, { timeout: 15_000 });
  expect(csrfResponse.ok()).toBeTruthy();
  const { token } = await csrfResponse.json() as { token: string };
  const login = await client.post(`${apiBase}/auth/login`, {
    headers: { 'X-CSRF-Token': token },
    data: { email, password },
    timeout: 15_000,
  });
  expect(login.status(), `API session login failed for ${email}: ${await login.text()}`).toBe(201);
  return client;
}

test('T-03 intake conversion is gated, partner-authorized, canonical, and visible in another session', async ({ page }) => {
  await signInSeedAdmin(page);

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const clientName = `Synthetic T-03 Client ${suffix}`;
  const intakeResponse = await postJson(page.request, '/intake', {
    clientName,
    phone: '+254700123456',
    nationalId: `T03-${suffix}`,
    practiceArea: 'Personal Injury',
    matterType: 'Road Traffic Accident',
    incidentDate: '2026-11-01T00:00:00.000Z',
    briefDescription: 'Synthetic browser acceptance intake. No real client data.',
    parties: [{ name: `Synthetic T-03 Defendant ${suffix}`, role: 'DEFENDANT', idOrRegNumber: `REG-${suffix}` }],
  });
  expect(intakeResponse.ok()).toBeTruthy();
  const intake = await intakeResponse.json() as { id: string };

  const conversionOptions = {
    supervisingUserId: 'doc-test-approver',
    originatingBranchId: 'not-used-before-prerequisites',
    responsibleBranchId: 'not-used-before-prerequisites',
  };
  const blockedConversion = await postJson(page.request, `/intake/${intake.id}/convert`, conversionOptions);
  expect(blockedConversion.status()).toBe(400);
  expect(await blockedConversion.text()).toContain('Conflict clearance is required');

  const conflictResponse = await postJson(page.request, `/intake/${intake.id}/conflict-search`, {});
  expect(conflictResponse.ok()).toBeTruthy();
  expect((await conflictResponse.json()).status).toBe('CLEAR');

  const kycResponse = await postJson(page.request, `/intake/${intake.id}/kyc`, {
    idDocumentType: 'NATIONAL_ID',
    idNumber: `T03-${suffix}`,
    idVerified: true,
    kycDocumentIds: [],
    warrantToActSigned: true,
    retainerAgreementSigned: true,
    retainerDepositPaid: false,
    termsAccepted: true,
  });
  expect(kycResponse.ok()).toBeTruthy();

  const unauthorizedApproval = await postJson(page.request, `/intake/${intake.id}/kyc/partner-approval`, { decision: 'APPROVED' });
  expect(unauthorizedApproval.status()).toBe(403);

  const password = process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!';
  const partnerSession = await createApiSession('documents.approver@example.test', password);
  try {
    const approval = await postJson(partnerSession, `/intake/${intake.id}/kyc/partner-approval`, { decision: 'APPROVED' });
    expect(approval.ok()).toBeTruthy();
    expect((await approval.json()).partnerApproval).toBe('APPROVED');
  } finally {
    await partnerSession.dispose();
  }

  await page.reload();
  await page.getByRole('button', { name: 'Clients & Intake', exact: true }).click();
  const search = page.getByPlaceholder('Search by claimant, phone, ID, or incident...');
  await search.fill(clientName);
  await expect(page.getByText(clientName, { exact: true })).toBeVisible();
  const openMatter = page.getByRole('button', { name: 'Open Matter', exact: true });
  await expect(openMatter).toBeEnabled();
  await openMatter.click();

  await expect(page.getByRole('heading', { name: `Open a matter for ${clientName}` })).toBeVisible();
  const supervisor = page.locator('label').filter({ hasText: /^Supervising partner/ }).locator('select');
  await supervisor.selectOption('doc-test-approver');
  const createMatter = page.getByRole('button', { name: 'Create Matter', exact: true });
  await expect(createMatter).toBeEnabled();

  const conversionPath = new RegExp(`/intake/${intake.id}/convert$`);
  const conversionRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && conversionPath.test(new URL(request.url()).pathname)
  );
  const conversionResponsePromise = page.waitForResponse((response) =>
    response.request().method() === 'POST' && conversionPath.test(new URL(response.url()).pathname)
  );
  await createMatter.click();
  const [conversionRequest, conversionResponse] = await Promise.all([conversionRequestPromise, conversionResponsePromise]);
  expect(conversionResponse.ok()).toBeTruthy();
  const conversionPayload = conversionRequest.postDataJSON();
  const matter = await conversionResponse.json() as { id: string; internalReference: string; title: string };
  expect(matter.internalReference).toMatch(/\/PI\/\d{4}\/\d{5}$/);
  await expect(page.getByText(matter.internalReference, { exact: false })).toBeVisible();

  const secondSession = await createApiSession(
    process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test',
    password,
  );
  try {
    const storedMatterResponse = await secondSession.get(`${apiBase}/matters/${matter.id}`, { timeout: 15_000 });
    expect(storedMatterResponse.ok()).toBeTruthy();
    expect((await storedMatterResponse.json()).internalReference).toBe(matter.internalReference);

    const replay = await postJson(secondSession, `/intake/${intake.id}/convert`, conversionPayload);
    expect(replay.ok()).toBeTruthy();
    expect((await replay.json()).id).toBe(matter.id);
  } finally {
    await secondSession.dispose();
  }

  await page.goto(`${webBase}/matters/${matter.id}`);
  await expect(page.getByText(matter.internalReference, { exact: false })).toBeVisible();
});
