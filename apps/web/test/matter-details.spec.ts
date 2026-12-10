import { expect, request, test, type APIRequestContext } from '@playwright/test';
import { authenticateApiSession } from './fixtures/auth';

const apiBase = (process.env.TEST_API_URL || 'http://localhost:3015/api/v1').replace(/\/$/, '');

async function write(client: APIRequestContext, method: 'POST' | 'PATCH', path: string, data: unknown) {
  const csrf = await client.get(`${apiBase}/auth/csrf`);
  expect(csrf.ok()).toBeTruthy();
  const { token } = await csrf.json() as { token: string };
  return client.fetch(`${apiBase}${path}`, { method, headers: { 'X-CSRF-Token': token }, data });
}

test('MAT-03 matter details persist and reject a stale edit and an unauthorized writer', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await authenticateApiSession(page.request, apiBase, process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test');
  const identity = await page.request.get(`${apiBase}/auth/me`);
  expect(identity.ok()).toBeTruthy();
  const { id, homeBranchId } = await identity.json() as { id: string; homeBranchId: string };
  expect(homeBranchId).toBeTruthy();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const client = await write(page.request, 'POST', '/clients', { displayName: `Synthetic matter detail client ${suffix}` });
  expect(client.status(), await client.text()).toBe(201);
  const matter = await write(page.request, 'POST', '/matters', {
    clientId: (await client.json()).id,
    title: `Synthetic MAT-03 matter ${suffix}`,
    practiceArea: 'Civil Litigation',
    practiceCode: 'CIV',
    matterType: 'Synthetic detail acceptance',
    originatingBranchId: homeBranchId,
    responsibleBranchId: homeBranchId,
    supervisingUserId: id,
  });
  expect(matter.status(), await matter.text()).toBe(201);
  const record = await matter.json() as { id: string };
  const matterPath = `/matters/${record.id}`;
  const savedTitle = `Saved matter details ${suffix}`;

  await page.goto(matterPath);
  await page.getByRole('button', { name: 'Edit details', exact: true }).click();
  const editor = page.getByRole('dialog', { name: 'Edit matter details' });
  await editor.getByLabel('Matter title').fill(savedTitle);
  await editor.getByLabel('Summary').fill('Verified synthetic summary');
  await editor.getByLabel('Next action').fill('Review the synthetic file');
  await editor.getByLabel('Priority').selectOption('high');
  const [saved] = await Promise.all([
    page.waitForResponse((response) => response.request().method() === 'PATCH' && new URL(response.url()).pathname.endsWith(matterPath)),
    editor.getByRole('button', { name: 'Save details' }).click(),
  ]);
  expect(saved.ok(), await saved.text()).toBeTruthy();
  await expect(editor).toHaveCount(0);
  await expect(page.getByRole('heading', { name: savedTitle, exact: true })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Edit details', exact: true }).click();
  await expect(editor.getByLabel('Matter title')).toHaveValue(savedTitle);
  await expect(editor.getByLabel('Summary')).toHaveValue('Verified synthetic summary');
  await expect(editor.getByLabel('Next action')).toHaveValue('Review the synthetic file');
  await expect(editor.getByLabel('Priority')).toHaveValue('high');
  await editor.getByLabel('Matter title').fill('Unsaved stale title');

  const other = await request.newContext();
  try {
    await authenticateApiSession(other, apiBase, 'documents.approver@example.test');
    const existing = await other.get(`${apiBase}${matterPath}`);
    expect(existing.ok()).toBeTruthy();
    const version = await existing.json() as { title: string; updatedAt: string };
    expect(version.title).toBe(savedTitle);
    const external = await write(other, 'PATCH', matterPath, {
      title: `Concurrent saved title ${suffix}`,
      expectedUpdatedAt: version.updatedAt,
    });
    expect(external.ok(), await external.text()).toBeTruthy();
    await editor.getByRole('button', { name: 'Save details' }).click();
    await expect(editor.getByRole('alert')).toContainText('Matter changed');
    await expect(editor.getByLabel('Matter title')).toHaveValue('Unsaved stale title');
  } finally {
    await other.dispose();
  }

  const unauthorizedContext = await browser.newContext({ baseURL: process.env.TEST_WEB_URL || 'http://localhost:5173' });
  try {
    const unauthorized = await unauthorizedContext.newPage();
    await authenticateApiSession(unauthorizedContext.request, apiBase, 'documents.finance@example.test');
    await unauthorized.goto(matterPath);
    await expect(unauthorized.getByRole('heading', { name: `Concurrent saved title ${suffix}`, exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(unauthorized.getByRole('button', { name: 'Edit details', exact: true })).toHaveCount(0);
    const denied = await write(unauthorized.request, 'PATCH', matterPath, { title: 'Unauthorized title' });
    expect(denied.status()).toBe(403);
    const latest = await unauthorized.request.get(`${apiBase}${matterPath}`);
    expect(latest.ok()).toBeTruthy();
    expect((await latest.json()).title).toBe(`Concurrent saved title ${suffix}`);
  } finally {
    await unauthorizedContext.close();
  }
});
