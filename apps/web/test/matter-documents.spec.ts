import { readFile } from 'node:fs/promises';
import { expect, request, test, type APIRequestContext, type Page } from '@playwright/test';
import { authenticateApiSession } from './fixtures/auth';
import { syntheticPdf } from './fixtures/pdf';

const apiBase = (process.env.TEST_API_URL || 'http://localhost:3015/api/v1').replace(/\/$/, '');
const webBase = process.env.TEST_WEB_URL || 'http://localhost:5173';

async function post(client: APIRequestContext, path: string, data: unknown) {
  const csrf = await client.get(`${apiBase}/auth/csrf`);
  expect(csrf.ok()).toBeTruthy();
  const { token } = await csrf.json() as { token: string };
  return client.post(`${apiBase}${path}`, { headers: { 'X-CSRF-Token': token }, data });
}

async function openDocuments(page: Page, matterId: string) {
  await page.goto(`${webBase}/matters/${matterId}`);
  await page.getByRole('main').getByRole('button', { name: 'Documents', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Matter documents' })).toBeVisible();
}

test('T-10 uploads and downloads immutable private versions from Matter Documents', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await authenticateApiSession(page.request, apiBase, process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test');
  const me = await (await page.request.get(`${apiBase}/auth/me`)).json() as { id: string; homeBranchId: string };
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const client = await post(page.request, '/clients', { displayName: `Synthetic document client ${suffix}` });
  expect(client.ok(), await client.text()).toBeTruthy();
  const clientId = (await client.json()).id;
  async function createMatter(label: string) {
    const response = await post(page.request, '/matters', {
      clientId, title: `Synthetic document ${label} ${suffix}`,
      practiceArea: 'Civil Litigation', practiceCode: 'CIV', matterType: 'Synthetic document acceptance',
      originatingBranchId: me.homeBranchId, responsibleBranchId: me.homeBranchId, supervisingUserId: me.id,
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    return response.json() as Promise<{ id: string }>;
  }
  const matter = await createMatter('matter');
  const other = await createMatter('other matter');
  const title = `Synthetic stored document ${suffix}`;
  const otherTitle = `Synthetic other document ${suffix}`;
  const otherDoc = await post(page.request, '/documents', {
    matterId: other.id, title: otherTitle, documentType: 'Letter', category: 'Correspondence', confidentialityLevel: 'STANDARD',
  });
  expect(otherDoc.ok()).toBeTruthy();
  const first = syntheticPdf(200);
  const second = syntheticPdf(204);

  await openDocuments(page, matter.id);
  const stored = page.getByLabel('Stored document');
  await expect(stored.locator('option')).toHaveText(['Choose document']);
  const form = page.getByRole('form', { name: 'New document' });
  await expect(form.getByLabel('Matter', { exact: true })).toHaveCount(0);
  await form.getByLabel('Title', { exact: true }).fill(title);
  await form.getByLabel('Initial file (optional)').setInputFiles({ name: 'v1.pdf', mimeType: 'application/pdf', buffer: first });

  await page.route('**/documents/*/versions', route => route.abort());
  await form.getByRole('button', { name: 'Create document' }).click();
  await expect(page.getByRole('alert')).toContainText('Document record created. Its file upload was not confirmed.');
  await expect(page.getByText('Document and first version saved.', { exact: true })).toHaveCount(0);
  await page.unroute('**/documents/*/versions');
  const rowsResponse = await page.request.get(`${apiBase}/documents?matterId=${matter.id}`);
  expect(rowsResponse.ok()).toBeTruthy();
  const rows = await rowsResponse.json() as { id: string; title: string; versions: unknown[] }[];
  expect(rows.filter(row => row.title === title)).toHaveLength(1);
  const record = rows.find(row => row.title === title)!;
  expect(record.versions).toHaveLength(0);

  const path = `/api/v1/documents/${record.id}/versions`;
  const [initial] = await Promise.all([
    page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === path),
    page.getByRole('button', { name: 'Retry file upload' }).click(),
  ]);
  expect(initial.ok(), await initial.text()).toBeTruthy();
  const v1 = await initial.json() as { id: string; versionNumber: number; storagePath?: string };
  expect(v1.versionNumber).toBe(1);
  expect(v1.storagePath).toBeUndefined();
  await expect(page.getByRole('button', { name: 'Download selected version' })).toBeVisible();

  const [edited] = await Promise.all([
    page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === path),
    page.getByLabel('Upload a new version').setInputFiles({ name: 'v2.pdf', mimeType: 'application/pdf', buffer: second }),
  ]);
  expect(edited.ok(), await edited.text()).toBeTruthy();
  const v2 = await edited.json() as { id: string; versionNumber: number };
  expect(v2.versionNumber).toBe(2);

  const reader = await browser.newContext({ acceptDownloads: true });
  try {
    await authenticateApiSession(reader.request, apiBase, 'documents.limited@example.test');
    const readerPage = await reader.newPage();
    await openDocuments(readerPage, matter.id);
    const selector = readerPage.getByLabel('Stored document');
    await expect(selector.locator('option')).toHaveText(['Choose document', title]);
    await selector.selectOption(record.id);
    const versions = readerPage.getByRole('combobox', { name: 'Version', exact: true });
    await expect(versions).toHaveValue(v2.id);
    for (const [id, buffer] of [[v1.id, first], [v2.id, second]] as const) {
      await versions.selectOption(id);
      const [download] = await Promise.all([
        readerPage.waitForEvent('download', { timeout: 15_000 }),
        readerPage.getByRole('button', { name: 'Download selected version' }).click(),
      ]);
      expect(await readFile(await download.path())).toEqual(buffer);
    }
  } finally {
    await reader.close();
  }

  const outside = await request.newContext();
  try {
    await authenticateApiSession(outside, apiBase, 'documents.outsider@example.test');
    const denied = await outside.get(`${apiBase}/documents/versions/${v1.id}/download`);
    expect(denied.status()).toBe(404);
  } finally {
    await outside.dispose();
  }
});
