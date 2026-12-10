import { expect, test, type APIRequestContext, type Page } from '@playwright/test';
import { authenticateApiSession, openAuthenticatedWorkspace } from './fixtures/auth';

const apiBase = (process.env.TEST_API_URL || 'http://localhost:3015/api/v1').replace(/\/$/, '');
const webBase = process.env.TEST_WEB_URL || 'http://localhost:5173';

async function post(client: APIRequestContext, path: string, data: unknown) {
  const csrf = await client.get(`${apiBase}/auth/csrf`);
  expect(csrf.ok()).toBeTruthy();
  const { token } = await csrf.json() as { token: string };
  return client.post(`${apiBase}${path}`, { headers: { 'X-CSRF-Token': token }, data });
}

async function openStage(page: Page, matterId: string) {
  await openAuthenticatedWorkspace(page, `${webBase}/matters/${matterId}`);
  await page.getByRole('button', { name: /^Workflow \(Stage/ }).click();
  await page.getByRole('button', { name: '12. Pre-Trial Directions', exact: true }).click();
  return page.getByRole('region', { name: 'Pre-trial requirements' });
}

test('CT-04 pre-trial requirements follow saved directions, task evidence and role permissions', async ({ page, browser }) => {
  test.setTimeout(120_000);
  await authenticateApiSession(page.request, apiBase, process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test');
  const meResponse = await page.request.get(`${apiBase}/auth/me`);
  expect(meResponse.ok()).toBeTruthy();
  const me = await meResponse.json() as { id: string; homeBranchId: string };
  expect(me.homeBranchId).toBeTruthy();
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const client = await post(page.request, '/clients', { displayName: `Synthetic pre-trial client ${suffix}` });
  expect(client.status(), await client.text()).toBe(201);
  const matter = await post(page.request, '/matters', {
    clientId: (await client.json()).id, title: `Synthetic pre-trial matter ${suffix}`,
    practiceArea: 'Civil Litigation', practiceCode: 'CIV', matterType: 'Synthetic compliance acceptance',
    originatingBranchId: me.homeBranchId, responsibleBranchId: me.homeBranchId, supervisingUserId: me.id,
  });
  expect(matter.status(), await matter.text()).toBe(201);
  const { id: matterId } = await matter.json() as { id: string };
  const panel = await openStage(page, matterId);
  await expect(panel.getByText(/No court directions are recorded/)).toBeVisible();

  const hearingTitle = `Synthetic pre-trial directions ${suffix}`;
  const startAt = new Date(Date.now() - 86_400_000);
  const courtEvent = await post(page.request, '/calendar/events', {
    matterId, title: hearingTitle, eventType: 'COURT', startAt: startAt.toISOString(),
    endAt: new Date(startAt.getTime() + 3_600_000).toISOString(),
    timezone: 'Africa/Nairobi', assignedUserId: me.id, sourceType: 'ACCEPTANCE', editPolicy: 'REASON_REQUIRED',
  });
  expect(courtEvent.status(), await courtEvent.text()).toBe(201);
  const eventId = (await courtEvent.json()).id;
  const outcome = await post(page.request, `/calendar/events/${eventId}/court-outcome`, {
    outcome: 'Synthetic court directions given', status: 'attended', directions: 'Exchange witness statements by the recorded date.',
    deadline: { officialDueAt: new Date(Date.now() + 7 * 86_400_000).toISOString(), title: 'Exchange witness statements',
      taskTitle: 'Confirm witness statements', assignedToId: me.id },
  });
  expect(outcome.ok(), await outcome.text()).toBeTruthy();
  const { outcome: savedOutcome, task } = await outcome.json() as { outcome: { id: string }; task: { id: string } };
  expect(task.id).toBeTruthy();
  await panel.getByRole('button', { name: 'Refresh records' }).click();
  await expect(panel.getByText(/Official deadline/)).toBeVisible();
  await panel.getByRole('button', { name: 'Add requirement' }).click();
  const form = panel.getByRole('form', { name: 'Add pre-trial requirement' });
  const description = 'Confirm witness statement exchange';
  await form.getByLabel('Requirement', { exact: true }).fill(description);
  await form.getByLabel('Evidence needed').selectOption('TASK');
  await form.getByLabel('Linked task').selectOption(task.id);

  const requirementsPath = `/court/matters/${matterId}/compliance/requirements`;
  await page.route(`**${requirementsPath}`, route => route.request().method() === 'POST' ? route.abort() : route.continue());
  await form.getByRole('button', { name: 'Save requirement' }).click();
  await expect(form.getByRole('alert')).toBeVisible();
  await expect(form.getByLabel('Requirement', { exact: true })).toHaveValue(description);
  await expect(panel.getByText('Requirement saved.', { exact: true })).toHaveCount(0);
  await page.unroute(`**${requirementsPath}`);

  await form.getByRole('button', { name: 'Save requirement' }).click();
  await expect(panel.getByText('Requirement saved.', { exact: true })).toBeVisible();
  await expect(panel.getByText('Linked task is incomplete.')).toBeVisible();
  const completed = await post(page.request, `/tasks/${task.id}/status`, { status: 'COMPLETED' });
  expect(completed.ok(), await completed.text()).toBeTruthy();
  await panel.getByRole('button', { name: 'Refresh records' }).click();
  await expect(panel.getByText('Evidence complete', { exact: true })).toBeVisible();
  await expect(panel.getByText('All recorded requirements for these directions have evidence.', { exact: true })).toBeVisible();

  const reader = await browser.newContext({ viewport: { width: 390, height: 844 } });
  try {
    await authenticateApiSession(reader.request, apiBase, 'documents.limited@example.test');
    const readerPanel = await openStage(await reader.newPage(), matterId);
    await expect(readerPanel.getByText(description, { exact: true })).toBeVisible({ timeout: 20_000 });
    await expect(readerPanel.getByText('Evidence complete', { exact: true })).toBeVisible();
    await expect(readerPanel.getByRole('button', { name: 'Add requirement' })).toHaveCount(0);
    await expect(readerPanel.getByRole('button', { name: 'Edit requirement' })).toHaveCount(0);
    const denied = await post(reader.request, requirementsPath, {
      outcomeId: savedOutcome.id, requestKey: crypto.randomUUID(), title: 'Unauthorized requirement',
      evidenceKind: 'TASK', taskId: task.id, documentVersionId: null,
    });
    expect(denied.status()).toBe(403);
  } finally {
    await reader.close();
  }
});
