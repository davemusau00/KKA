import { expect, test, type APIRequestContext, type Browser } from '@playwright/test';
import { authenticateApiSession } from './fixtures/auth';

const apiBase = (process.env.TEST_API_URL || 'http://localhost:3015/api/v1').replace(/\/$/, '');
const webBase = process.env.TEST_WEB_URL || 'http://localhost:5173';

function syntheticPdf() {
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 200] /Resources << >> >>',
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = pdf.length;
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return String(offset).padStart(10, '0');
  });
  const xref = pdf.length;
  pdf += `xref\n0 4\n0000000000 65535 f \n${offsets.map((offset) => `${offset} 00000 n \n`).join('')}trailer\n<< /Root 1 0 R /Size 4 >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

async function postJson(client: APIRequestContext, path: string, data: unknown) {
  const csrfResponse = await client.get(`${apiBase}/auth/csrf`, { timeout: 15_000 });
  expect(csrfResponse.ok()).toBeTruthy();
  const { token } = await csrfResponse.json() as { token: string };
  return client.post(`${apiBase}${path}`, { headers: { 'X-CSRF-Token': token }, data, timeout: 20_000 });
}

async function createStoredDocument(client: APIRequestContext, matterId: string, title: string, approved: boolean) {
  const created = await postJson(client, '/documents', {
    matterId, title, category: 'Court evidence', documentType: title, confidentialityLevel: 'STANDARD',
  });
  expect(created.ok(), await created.text()).toBeTruthy();
  const document = await created.json() as { id: string };
  const csrfResponse = await client.get(`${apiBase}/auth/csrf`, { timeout: 15_000 });
  const { token } = await csrfResponse.json() as { token: string };
  const uploaded = await client.post(`${apiBase}/documents/${document.id}/versions`, {
    headers: { 'X-CSRF-Token': token },
    multipart: {
      file: { name: `${title.replaceAll(' ', '-')}.pdf`, mimeType: 'application/pdf', buffer: syntheticPdf() },
      changeSummary: 'Synthetic T-07 browser acceptance evidence',
    },
    timeout: 20_000,
  });
  expect(uploaded.ok(), await uploaded.text()).toBeTruthy();
  const version = await uploaded.json() as { id: string };

  if (approved) {
    const meResponse = await client.get(`${apiBase}/auth/me`, { timeout: 15_000 });
    expect(meResponse.ok()).toBeTruthy();
    const me = await meResponse.json() as { id: string };
    const review = await postJson(client, `/documents/${document.id}/review`, { reviewerId: me.id, comment: 'Synthetic acceptance fixture review' });
    expect(review.ok(), await review.text()).toBeTruthy();
    const decision = await postJson(client, `/documents/${document.id}/review-decision`, { decision: 'APPROVED', comment: 'Synthetic acceptance fixture approved' });
    expect(decision.ok(), await decision.text()).toBeTruthy();
  }
  return { documentId: document.id, versionId: version.id };
}

async function openAuthenticatedCourtPage(browser: Browser) {
  const context = await browser.newContext({ baseURL: webBase });
  const page = await context.newPage();
  await authenticateApiSession(page.request, apiBase, 'documents.limited@example.test');
  await page.goto(`${webBase}/court`);
  await page.getByRole('button', { name: 'Filing and service', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Filing and service evidence' })).toBeVisible({ timeout: 20_000 });
  return { context, page };
}

test('T-07 court filing and service evidence persists across reload and a second session', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await authenticateApiSession(page.request, apiBase, process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test');
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const meResponse = await page.request.get(`${apiBase}/auth/me`, { timeout: 15_000 });
  expect(meResponse.ok()).toBeTruthy();
  const me = await meResponse.json() as { id: string };
  const branchesResponse = await page.request.get(`${apiBase}/organization/branches`, { timeout: 15_000 });
  expect(branchesResponse.ok()).toBeTruthy();
  const branches = await branchesResponse.json() as Array<{ id: string; active?: boolean }>;
  const branch = branches.find((row) => row.active !== false);
  expect(branch, 'The isolated acceptance database must contain an active branch').toBeTruthy();
  const clientResponse = await postJson(page.request, '/clients', {
    type: 'PERSON', displayName: `Synthetic T-07 client ${suffix}`, phone: `+2547${Date.now().toString().slice(-8)}`,
  });
  expect(clientResponse.ok(), await clientResponse.text()).toBeTruthy();
  const client = await clientResponse.json() as { id: string };
  const matterResponse = await postJson(page.request, '/matters', {
    clientId: client.id,
    title: `Synthetic T-07 matter ${suffix}`,
    practiceArea: 'Civil Litigation',
    practiceCode: 'CIV',
    matterType: 'Court evidence acceptance',
    originatingBranchId: branch!.id,
    responsibleBranchId: branch!.id,
    supervisingUserId: me.id,
    priority: 'MEDIUM',
    summary: 'Synthetic court workflow acceptance fixture; contains no client data.',
  });
  expect(matterResponse.ok(), await matterResponse.text()).toBeTruthy();
  const matter = await matterResponse.json() as { id: string; internalReference: string; title: string };

  const pleading = await createStoredDocument(page.request, matter!.id, `Synthetic T-07 approved pleading ${suffix}`, true);
  const receipt = await createStoredDocument(page.request, matter!.id, `Synthetic T-07 registry receipt ${suffix}`, false);
  const summons = await createStoredDocument(page.request, matter!.id, `Synthetic T-07 approved summons ${suffix}`, true);
  const affidavit = await createStoredDocument(page.request, matter!.id, `Synthetic T-07 affidavit ${suffix}`, false);

  await page.goto(`${webBase}/court`);
  await page.getByRole('button', { name: 'Filing and service', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Filing and service evidence' })).toBeVisible();
  await page.getByLabel('Current matter for court records').selectOption(matter!.id);
  await page.getByRole('button', { name: 'Prepare filing package' }).click();
  await page.getByLabel('Court station').fill(`Synthetic registry ${suffix}`);
  await page.getByLabel('Approved filing document version').selectOption(`${pleading.documentId}::${pleading.versionId}`);
  const createFilingResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/court/filings');
  await page.getByRole('button', { name: 'Save prepared package', exact: true }).click();
  const createdFilingResponse = await createFilingResponse;
  expect(createdFilingResponse.status(), await createdFilingResponse.text()).toBe(201);
  const filing = await createdFilingResponse.json() as { id: string; status: string };
  expect(filing.status).toBe('READY_TO_FILE');

  const skippedAcceptance = await postJson(page.request, `/court/filings/${filing.id}/transition`, {
    action: 'ACCEPT', acceptedAt: new Date().toISOString(), courtReceiptDocumentId: receipt.documentId,
    courtReceiptDocumentVersionId: receipt.versionId,
  });
  expect(skippedAcceptance.status()).toBe(400);

  const filingCard = page.locator('article').filter({ hasText: `Synthetic registry ${suffix}` });
  await filingCard.getByRole('button', { name: 'Record evidence' }).click();
  await filingCard.getByLabel('Actual CTS/registry reference').fill(`SYN-CTS-${suffix}`);
  const submitResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/court/filings/${filing.id}/transition`);
  await filingCard.getByRole('button', { name: 'Save submission evidence' }).click();
  expect((await submitResponse).ok()).toBeTruthy();
  await expect(filingCard.getByText('SUBMITTED', { exact: true })).toBeVisible();

  await filingCard.getByRole('button', { name: 'Record evidence' }).click();
  await filingCard.getByLabel('Court receipt document version').selectOption(`${receipt.documentId}::${receipt.versionId}`);
  const acceptanceResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/court/filings/${filing.id}/transition`);
  await filingCard.getByRole('button', { name: 'Save acceptance evidence' }).click();
  expect((await acceptanceResponse).ok()).toBeTruthy();
  await expect(filingCard.getByText('ACCEPTED', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Add service requirement' }).click();
  await page.getByLabel('Approved summons/process document version').selectOption(`${summons.documentId}::${summons.versionId}`);
  await page.getByLabel('Party to serve').fill(`Synthetic T-07 respondent ${suffix}`);
  await page.getByLabel('Service address').fill('Synthetic service address');
  const createServiceResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/court/service');
  await page.getByRole('button', { name: 'Save service requirement' }).click();
  const createdServiceResponse = await createServiceResponse;
  expect(createdServiceResponse.status(), await createdServiceResponse.text()).toBe(201);
  const serviceRecord = await createdServiceResponse.json() as { id: string; status: string };
  expect(serviceRecord.status).toBe('REQUESTED');

  const servedWithoutEvidence = await postJson(page.request, `/court/service/${serviceRecord.id}/attempts`, {
    idempotencyKey: `invalid-${suffix}-served`, attemptedAt: new Date().toISOString(), outcome: 'Synthetic delivery', served: true,
  });
  expect(servedWithoutEvidence.status()).toBe(400);

  const serviceCard = page.locator('article').filter({ hasText: `Synthetic T-07 respondent ${suffix}` });
  await serviceCard.getByRole('button', { name: 'Record attempt' }).click();
  await serviceCard.getByLabel('Attempt outcome').fill('Delivered to the named party');
  await serviceCard.getByLabel('Service was effected and the affidavit version below is attached').check();
  await serviceCard.getByLabel('Affidavit of service version').selectOption(`${affidavit.documentId}::${affidavit.versionId}`);
  const attemptResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/court/service/${serviceRecord.id}/attempts`);
  await serviceCard.getByRole('button', { name: 'Save service attempt' }).click();
  expect((await attemptResponse).ok()).toBeTruthy();
  await expect(serviceCard.getByText('SERVED', { exact: true })).toBeVisible();

  await serviceCard.getByRole('button', { name: 'Record affidavit filing' }).click();
  await serviceCard.getByLabel('Actual CTS/registry filing reference').fill(`SYN-AFF-${suffix}`);
  const affidavitResponse = page.waitForResponse((response) => response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/court/service/${serviceRecord.id}/affidavit-filed`);
  await serviceCard.getByRole('button', { name: 'Save affidavit filing evidence' }).click();
  expect((await affidavitResponse).ok()).toBeTruthy();
  await expect(serviceCard.getByText('FILED', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Filing and service', exact: true }).click();
  await expect(filingCard.getByText('ACCEPTED', { exact: true })).toBeVisible();

  const { context: secondContext, page: secondPage } = await openAuthenticatedCourtPage(browser);
  try {
    await secondPage.getByLabel('Current matter for court records').selectOption(matter!.id);
    await expect(secondPage.locator('article').filter({ hasText: `Synthetic registry ${suffix}` }).getByText('ACCEPTED', { exact: true })).toBeVisible();
    const secondSessionService = secondPage.locator('article').filter({ hasText: `Synthetic T-07 respondent ${suffix}` });
    await expect(secondSessionService.getByText('FILED', { exact: true })).toBeVisible();
    await expect(secondSessionService.getByText(`SYN-AFF-${suffix}`, { exact: false })).toBeVisible();
    await expect(secondPage.getByRole('button', { name: 'Prepare filing package' })).toHaveCount(0);
    await expect(secondPage.getByRole('button', { name: 'Add service requirement' })).toHaveCount(0);
    const denied = await postJson(secondPage.request, '/court/filings', {
      matterId: matter.id, courtStation: 'Synthetic unauthorized preparation',
      documentId: pleading.documentId, documentVersionId: pleading.versionId, filingMethod: 'MANUAL_CTS',
    });
    expect(denied.status()).toBe(403);
  } finally {
    await secondContext.close();
  }
});
