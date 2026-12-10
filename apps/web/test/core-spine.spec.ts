import { expect, request, type APIRequestContext, test } from '@playwright/test';
import { signInSeedAdmin, signInUser } from './fixtures/auth';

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

async function patchJson(client: APIRequestContext, path: string, data: unknown) {
  const csrfResponse = await client.get(`${apiBase}/auth/csrf`, { timeout: 15_000 });
  expect(csrfResponse.ok()).toBeTruthy();
  const { token } = await csrfResponse.json() as { token: string };
  return client.patch(`${apiBase}${path}`, {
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

test('T-04 stage gates block until resolved, then persist a handoff acknowledged by its recipient', async ({ page, browser }) => {
  await signInSeedAdmin(page);

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const requiredTaskTitle = `Synthetic T-04 required task ${suffix}`;
  const matterTitle = `Synthetic T-04 handoff matter ${suffix}`;
  const branchesResponse = await page.request.get(`${apiBase}/organization/branches`, { timeout: 15_000 });
  expect(branchesResponse.ok()).toBeTruthy();
  const branches = await branchesResponse.json() as Array<{ id: string; code: string; active: boolean }>;
  const branch = branches.find((candidate) => candidate.code === 'NRB' && candidate.active) ?? branches.find((candidate) => candidate.active);
  expect(branch, 'an active firm branch is required for the acceptance matter').toBeTruthy();

  const clientResponse = await postJson(page.request, '/clients', {
    type: 'PERSON',
    displayName: `Synthetic T-04 Client ${suffix}`,
    phone: '+254700123456',
  });
  expect(clientResponse.status(), await clientResponse.text()).toBe(201);
  const client = await clientResponse.json() as { id: string };

  const templateResponse = await postJson(page.request, '/workflows', {
    name: `Synthetic T-04 Workflow ${suffix}`,
    practiceArea: 'Personal Injury',
    matterType: `T-04 Acceptance ${suffix}`,
    description: 'Disposable browser acceptance workflow.',
  });
  expect(templateResponse.status(), await templateResponse.text()).toBe(201);
  const template = await templateResponse.json() as { id: string };

  const versionResponse = await postJson(page.request, `/workflows/${template.id}/versions`, {
    stages: [
      {
        stageNumber: 1,
        code: 'INTAKE',
        name: 'Intake Review',
        allowedNextStageCodes: ['REVIEW'],
        requiredTaskTitles: [requiredTaskTitle],
      },
      { stageNumber: 2, code: 'REVIEW', name: 'Receiving Review', allowedNextStageCodes: [] },
    ],
  });
  expect(versionResponse.status(), await versionResponse.text()).toBe(201);
  const version = await versionResponse.json() as { id: string };
  const publishResponse = await postJson(page.request, `/workflows/versions/${version.id}/publish`, {});
  expect(publishResponse.ok(), await publishResponse.text()).toBeTruthy();

  const matterResponse = await postJson(page.request, '/matters', {
    clientId: client.id,
    title: matterTitle,
    practiceArea: 'Personal Injury',
    practiceCode: 'PI',
    matterType: `T-04 Acceptance ${suffix}`,
    workflowVersionId: version.id,
    originatingBranchId: branch!.id,
    responsibleBranchId: branch!.id,
    supervisingUserId: 'doc-test-approver',
    currentStageOwnerId: 'doc-test-approver',
    priority: 'MEDIUM',
    summary: 'Synthetic acceptance record only.',
    nextAction: 'Complete the required stage task.',
  });
  expect(matterResponse.status(), await matterResponse.text()).toBe(201);
  const matter = await matterResponse.json() as { id: string; internalReference: string; currentStageId: number };

  const taskResponse = await postJson(page.request, '/tasks', {
    matterId: matter.id,
    stageNumber: 1,
    title: requiredTaskTitle,
    assignedToId: 'doc-test-approver',
    priority: 'MEDIUM',
    dueAt: new Date(Date.now() + 86_400_000).toISOString(),
  });
  expect(taskResponse.status(), await taskResponse.text()).toBe(201);
  const task = await taskResponse.json() as { id: string };

  const gateResponse = await page.request.get(`${apiBase}/matters/${matter.id}/stage-validation/2`, { timeout: 15_000 });
  expect(gateResponse.ok()).toBeTruthy();
  const blockedGate = await gateResponse.json() as { canAdvance: boolean; blockers: Array<{ type: string; message: string; ids?: string[] }> };
  expect(blockedGate.canAdvance).toBe(false);
  expect(blockedGate.blockers.some((blocker) =>
    (blocker.type === 'tasks' && blocker.ids?.includes(task.id)) ||
    (blocker.type === 'required_tasks' && blocker.message.includes(requiredTaskTitle))
  ), JSON.stringify(blockedGate)).toBeTruthy();

  await page.goto(`${webBase}/matters/${matter.id}`);
  await expect(page.getByText(matter.internalReference, { exact: false })).toBeVisible();
  await page.getByRole('button', { name: /Handoffs \(0\)/ }).click();
  await page.getByRole('button', { name: 'Advance Matter Stage', exact: true }).click();
  await expect(page.getByText('Transition is blocked by server prerequisites.', { exact: false })).toBeVisible();
  await expect(page.getByText(requiredTaskTitle, { exact: false })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Execute Stage Advance', exact: true })).toBeDisabled();

  const blockedTransition = await postJson(page.request, `/matters/${matter.id}/stage-transitions`, {
    toStageNumber: 2,
    expectedCurrentStageId: 1,
    newOwnerUserId: 'doc-test-advocate',
    handoffNotes: 'Blocked until the required task is complete.',
    override: false,
  });
  expect(blockedTransition.status()).toBe(400);

  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  const completeTask = await postJson(page.request, `/tasks/${task.id}/status`, { status: 'COMPLETED' });
  expect(completeTask.ok(), await completeTask.text()).toBeTruthy();

  await page.getByRole('button', { name: 'Advance Matter Stage', exact: true }).click();
  await expect(page.getByText('Server reports that stage prerequisites are met.', { exact: true })).toBeVisible();
  await page.getByLabel('Stage owner').selectOption('doc-test-advocate');
  await page.getByPlaceholder('Record the verified work completed, remaining issues, and the next action for the receiving owner.')
    .fill('Required intake review completed; receiving advocate to prepare the review plan.');
  const transitionResponsePromise = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/matters/${matter.id}/stage-transitions`
  );
  await page.getByRole('button', { name: 'Execute Stage Advance', exact: true }).click();
  const transitionResponse = await transitionResponsePromise;
  expect(transitionResponse.status(), await transitionResponse.text()).toBe(201);

  const persistedMatterResponse = await page.request.get(`${apiBase}/matters/${matter.id}`, { timeout: 15_000 });
  expect(persistedMatterResponse.ok()).toBeTruthy();
  const persistedMatter = await persistedMatterResponse.json() as { currentStageId: number; currentStageOwnerId: string };
  expect(persistedMatter.currentStageId).toBe(2);
  expect(persistedMatter.currentStageOwnerId).toBe('doc-test-advocate');
  const handoffsResponse = await page.request.get(`${apiBase}/matters/handoffs`, { timeout: 15_000 });
  expect(handoffsResponse.ok()).toBeTruthy();
  const handoffs = await handoffsResponse.json() as Array<{ id: string; matterId: string; toUserId: string; acknowledgedAt: string | null; handoffNotes: string }>;
  const handoff = handoffs.find((candidate) => candidate.matterId === matter.id);
  expect(handoff?.toUserId).toBe('doc-test-advocate');
  expect(handoff?.handoffNotes).toContain('Required intake review completed');
  expect(handoff?.acknowledgedAt).toBeNull();

  const receiverContext = await browser.newContext();
  try {
    const receiverPage = await receiverContext.newPage();
    await signInUser(
      receiverPage,
      'documents.advocate@example.test',
      process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!',
    );
    await receiverPage.goto(`${webBase}/matters/${matter.id}`);
    await expect(receiverPage.getByText(matter.internalReference, { exact: false })).toBeVisible();
    await receiverPage.getByRole('button', { name: /Handoffs \(1\)/ }).click();
    await expect(receiverPage.getByText('Awaiting receipt acceptance from', { exact: false })).toBeVisible();
    const acknowledgmentPromise = receiverPage.waitForResponse((response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/matters/handoffs/${handoff!.id}/acknowledge`
    );
    await receiverPage.getByRole('button', { name: 'Acknowledge Receipt & Accept Responsibility', exact: true }).first().click();
    expect((await acknowledgmentPromise).ok()).toBeTruthy();
    await expect(receiverPage.getByText('Accepted and acknowledged by', { exact: false }).first()).toBeVisible();
  } finally {
    await receiverContext.close();
  }

  const acknowledgedHandoffsResponse = await page.request.get(`${apiBase}/matters/handoffs`, { timeout: 15_000 });
  const acknowledgedHandoffs = await acknowledgedHandoffsResponse.json() as Array<{ id: string; acknowledgedByUserId: string | null; acknowledgedAt: string | null }>;
  const acknowledged = acknowledgedHandoffs.find((candidate) => candidate.id === handoff!.id);
  expect(acknowledged?.acknowledgedByUserId).toBe('doc-test-advocate');
  expect(acknowledged?.acknowledgedAt).toBeTruthy();
});

test('T-05 tasks save canonically, notify assignees, enforce dependencies, and protect official deadlines', async ({ page }) => {
  await signInSeedAdmin(page);
  await page.goto(`${webBase}/tasks`);
  await expect(page.getByRole('heading', { name: 'Tasks, Filings & Dependency Orders' })).toBeVisible();

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const prerequisiteTitle = `Synthetic T-05 prerequisite ${suffix}`;
  const dependentTitle = `Synthetic T-05 dependent task ${suffix}`;
  const tomorrow = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
  const officialDate = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10);

  const createTaskThroughUi = async (title: string, dependsOnTitle?: string, statutoryDate?: string, assigneeId?: string) => {
    await page.getByRole('button', { name: 'Create Task', exact: true }).first().click();
    const form = page.locator('form').filter({ has: page.getByRole('heading', { name: 'Create Action Task' }) });
    await expect(form).toBeVisible();
    await form.getByPlaceholder('e.g. Draft and file Notice of Appointment of Advocates').fill(title);
    const matterId = await form.getByLabel('Associated Matter').inputValue();
    if (assigneeId) await form.getByLabel('Assignee').selectOption(assigneeId);
    await form.locator('input[type="date"]').nth(0).fill(tomorrow);
    if (statutoryDate) await form.locator('input[type="date"]').nth(1).fill(statutoryDate);
    if (dependsOnTitle) await form.getByLabel(dependsOnTitle).check();

    const responsePromise = page.waitForResponse((response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/tasks'
    );
    await form.getByRole('button', { name: 'Create Task', exact: true }).click();
    const response = await responsePromise;
    expect(response.status(), await response.text()).toBe(201);
    const saved = await response.json() as { id: string; matterId: string | null; dueAt: string; officialDeadlineAt: string | null };
    expect(saved.matterId).toBe(matterId);
    await expect(form).toHaveCount(0);
    return saved;
  };

  const prerequisite = await createTaskThroughUi(prerequisiteTitle);
  await page.getByRole('button', { name: 'Firm-Wide', exact: true }).click();
  await expect(page.getByText(prerequisiteTitle, { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Tasks, Filings & Dependency Orders' })).toBeVisible();
  await page.getByRole('button', { name: 'Firm-Wide', exact: true }).click();

  const dependent = await createTaskThroughUi(dependentTitle, prerequisiteTitle, officialDate, 'doc-test-approver');
  expect(dependent.officialDeadlineAt).toBeTruthy();

  const taskListResponse = await page.request.get(`${apiBase}/tasks?matterId=${encodeURIComponent(dependent.matterId || '')}`);
  expect(taskListResponse.ok()).toBeTruthy();
  const taskList = await taskListResponse.json() as Array<{ id: string; title: string; status: string; dependencies?: Array<{ dependsOnId: string }>; officialDeadlineAt?: string | null }>;
  const persistedDependent = taskList.find((task) => task.id === dependent.id);
  expect(persistedDependent?.dependencies?.map((dependency) => dependency.dependsOnId)).toContain(prerequisite.id);
  expect(persistedDependent?.officialDeadlineAt).toBeTruthy();

  const partnerSession = await createApiSession(
    'documents.approver@example.test',
    process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!',
  );
  try {
    const notificationsResponse = await partnerSession.get(`${apiBase}/notifications`, { timeout: 15_000 });
    expect(notificationsResponse.ok()).toBeTruthy();
    const notifications = await notificationsResponse.json() as Array<{ category: string; message: string }>;
    expect(notifications.some((notification) => notification.category === 'ASSIGNMENT' && notification.message.includes(dependentTitle))).toBeTruthy();
  } finally {
    await partnerSession.dispose();
  }

  const changedDeadline = new Date(Date.now() + 20 * 86_400_000).toISOString();
  const deadlineEdit = await patchJson(page.request, `/tasks/${dependent.id}`, { officialDeadlineAt: changedDeadline });
  expect(deadlineEdit.status()).toBe(400);

  const serverBypass = await postJson(page.request, `/tasks/${dependent.id}/status`, { status: 'IN_PROGRESS' });
  expect(serverBypass.status()).toBe(400);
  await page.getByRole('combobox', { name: `Status for ${dependentTitle}` }).selectOption('in_progress');
  await expect(page.getByText('Task Dependency Protection Enforced', { exact: true })).toBeVisible();
  await expect(page.getByRole('combobox', { name: `Status for ${dependentTitle}` })).toHaveValue('todo');

  await page.getByRole('button', { name: 'Understood, Return', exact: true }).click();
  const prerequisiteCompletePromise = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/tasks/${prerequisite.id}/status`
  );
  await page.getByRole('combobox', { name: `Status for ${prerequisiteTitle}` }).selectOption('completed');
  expect((await prerequisiteCompletePromise).ok()).toBeTruthy();

  const dependentStartPromise = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/tasks/${dependent.id}/status`
  );
  await page.getByRole('combobox', { name: `Status for ${dependentTitle}` }).selectOption('in_progress');
  expect((await dependentStartPromise).ok()).toBeTruthy();

  const secondSession = await createApiSession(
    process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test',
    process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!',
  );
  try {
    const stored = await secondSession.get(`${apiBase}/tasks/${dependent.id}`, { timeout: 15_000 });
    expect(stored.ok()).toBeTruthy();
    const persisted = await stored.json() as { status: string; officialDeadlineAt: string | null; dependencies: Array<{ dependsOnId: string }> };
    expect(persisted.status).toBe('IN_PROGRESS');
    expect(persisted.officialDeadlineAt).toBe(dependent.officialDeadlineAt);
    expect(persisted.dependencies.map((dependency) => dependency.dependsOnId)).toContain(prerequisite.id);
  } finally {
    await secondSession.dispose();
  }

  await page.reload();
  await page.getByRole('button', { name: 'Firm-Wide', exact: true }).click();
  await expect(page.getByRole('combobox', { name: `Status for ${dependentTitle}` })).toHaveValue('in_progress');
});

const nairobiCalendarTest = test.extend({ timezoneId: 'America/Los_Angeles' });

nairobiCalendarTest('T-06 court outcomes persist linked court work, survive replay, and enforce recording permission', async ({ page, browser }) => {
  await signInSeedAdmin(page);

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const clientResponse = await postJson(page.request, '/clients', {
    type: 'PERSON',
    displayName: `Synthetic T-06 Client ${suffix}`,
    phone: '+254700123456',
  });
  expect(clientResponse.status(), await clientResponse.text()).toBe(201);
  const client = await clientResponse.json() as { id: string };
  const branchesResponse = await page.request.get(`${apiBase}/organization/branches`, { timeout: 15_000 });
  expect(branchesResponse.ok()).toBeTruthy();
  const branches = await branchesResponse.json() as Array<{ id: string; code: string; active: boolean }>;
  const branch = branches.find((candidate) => candidate.code === 'NRB' && candidate.active) ?? branches.find((candidate) => candidate.active);
  expect(branch, 'an active firm branch is required for the acceptance matter').toBeTruthy();

  const matterResponse = await postJson(page.request, '/matters', {
    clientId: client.id,
    title: `Synthetic T-06 Court Matter ${suffix}`,
    practiceArea: 'Personal Injury',
    practiceCode: 'PI',
    matterType: `T-06 Acceptance ${suffix}`,
    originatingBranchId: branch!.id,
    responsibleBranchId: branch!.id,
    supervisingUserId: 'doc-test-approver',
    currentStageOwnerId: 'doc-test-approver',
    priority: 'MEDIUM',
    summary: 'Synthetic court outcome acceptance record.',
  });
  expect(matterResponse.status(), await matterResponse.text()).toBe(201);
  const matter = await matterResponse.json() as { id: string; internalReference: string };

  const today = new Date().toLocaleDateString('sv-SE', { timeZone: 'Africa/Nairobi' });
  const eventTitle = `Synthetic T-06 Mention ${suffix}`;
  await page.goto(webBase + '/calendar');
  await expect(page.getByRole('heading', { name: 'Court Calendar & Case Appearances' })).toBeVisible();
  await page.getByRole('button', { name: 'agenda', exact: true }).click();
  await page.getByRole('button', { name: 'Diarize', exact: true }).click();
  const diary = page.locator('form').filter({ hasText: 'Diarize Court Appearance or Event' });
  await diary.getByPlaceholder('e.g. Plaint Mention for Directions before Hon. Justice Mwangi').fill(eventTitle);
  await diary.getByLabel('Associated Matter').selectOption(matter.id);
  await diary.getByLabel('Assigned Advocate / Staff').selectOption('doc-test-approver');
  await diary.locator('input[type="date"]').fill(today);
  await diary.getByLabel('Start time (Nairobi)').fill('08:15');
  const [eventResponse] = await Promise.all([
    page.waitForResponse(response => response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/v1/calendar/events'),
    diary.getByRole('button', { name: 'Save to Calendar', exact: true }).click(),
  ]);
  expect(eventResponse.status(), await eventResponse.text()).toBe(201);
  const event = await eventResponse.json() as { id: string; startAt: string; endAt: string };
  expect(event.startAt).toBe(today + 'T05:15:00.000Z');
  expect(event.endAt).toBe(today + 'T07:15:00.000Z');

  const firstEventCard = page.getByText(eventTitle, { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await firstEventCard.getByRole('button', { name: 'Details', exact: true }).click();
  await page.getByRole('button', { name: 'Reschedule', exact: true }).click();
  const rescheduleForm = page.locator('form').filter({ hasText: 'Reschedule Appearance / Event' });
  const newTime = rescheduleForm.getByLabel('New time (Nairobi)');
  await expect(newTime).toHaveValue('08:15');
  await newTime.fill('09:00');
  await rescheduleForm.locator('textarea').fill('Court confirmed the corrected start time.');
  const [rescheduleResponse] = await Promise.all([
    page.waitForResponse(response => response.request().method() === 'POST' &&
      new URL(response.url()).pathname === '/api/v1/calendar/events/' + event.id + '/reschedule'),
    rescheduleForm.getByRole('button', { name: 'Confirm Reschedule' }).click(),
  ]);
  expect(rescheduleResponse.ok(), await rescheduleResponse.text()).toBeTruthy();
  const rescheduled = await rescheduleResponse.json() as { event: { startAt: string; endAt: string } };
  expect(rescheduled.event.startAt).toBe(today + 'T06:00:00.000Z');
  expect(rescheduled.event.endAt).toBe(today + 'T08:00:00.000Z');

  const outcomeText = 'Court directed the respondent to file submissions and adjourned the matter for mention.';
  const offsetDate = (days: number) => new Date(Date.parse(today) + days * 86_400_000).toISOString().slice(0, 10);
  const nextHearingDate = offsetDate(2);
  const officialDeadlineDate = offsetDate(4);
  const expectedNextHearing = nextHearingDate + 'T06:00:00.000Z';
  const expectedDeadline = offsetDate(3) + 'T21:30:00.000Z';
  const filingTitle = `Synthetic T-06 Court Submissions ${suffix}`;

  await page.goto(`${webBase}/calendar`);
  await expect(page.getByRole('heading', { name: 'Court Calendar & Case Appearances' })).toBeVisible();
  await page.getByRole('button', { name: 'agenda', exact: true }).click();
  const eventCard = page.getByText(eventTitle, { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await expect(eventCard).toBeVisible();
  await expect(eventCard).toContainText('09:00');
  await eventCard.getByRole('button', { name: 'Record Outcome', exact: true }).click();

  const outcomeForm = page.locator('form').filter({ hasText: 'Record Court Outcome & Auto-Workflow' });
  await expect(outcomeForm).toBeVisible();
  await outcomeForm.locator('select').first().selectOption('adjourned');
  await outcomeForm.getByPlaceholder('e.g. Defendant counsel granted 14 days to file replying affidavit. Mention on 28th October for pre-trial directions...')
    .fill(outcomeText);
  await outcomeForm.getByLabel('Next appearance date and time (Nairobi)').fill(nextHearingDate + 'T09:00');
  await outcomeForm.locator('input[type="checkbox"]').first().check();
  await outcomeForm.getByLabel('Official filing date and time (Nairobi)').fill(officialDeadlineDate + 'T00:30');
  await outcomeForm.getByPlaceholder('e.g. File and serve Supplementary Affidavit & Submissions').fill(filingTitle);

  const outcomeRequestPromise = page.waitForRequest((request) =>
    request.method() === 'POST' && new URL(request.url()).pathname === `/api/v1/calendar/events/${event.id}/court-outcome`
  );
  const outcomeResponsePromise = page.waitForResponse((response) =>
    response.request().method() === 'POST' && new URL(response.url()).pathname === `/api/v1/calendar/events/${event.id}/court-outcome`
  );
  await outcomeForm.getByRole('button', { name: 'Save & Propagate Workflow', exact: true }).click();
  const [outcomeRequest, outcomeResponse] = await Promise.all([outcomeRequestPromise, outcomeResponsePromise]);
  expect(outcomeResponse.status(), await outcomeResponse.text()).toBe(201);
  const submittedOutcome = outcomeRequest.postDataJSON() as {
    outcome: string;
    status: string;
    nextDate?: string;
    directions?: string;
    deadline?: { officialDueAt: string; title: string; taskTitle?: string; assignedToId?: string };
  };
  expect(submittedOutcome.status).toBe('adjourned');
  expect(submittedOutcome.outcome).toBe(outcomeText);
  expect(submittedOutcome.nextDate).toBe(expectedNextHearing);
  expect(submittedOutcome.deadline?.title).toBe(filingTitle);
  expect(submittedOutcome.deadline?.officialDueAt).toBe(expectedDeadline);

  const outcomeResult = await outcomeResponse.json() as {
    replayed: boolean;
    calendarSyncStatus: string;
    outcome: { id: string; eventId: string; nextEventId: string | null; deadlineId: string | null; deadlineEventId: string | null; taskId: string | null };
    event: { id: string; status: string };
    nextEvent: { id: string; startAt: string } | null;
    deadline: { id: string; officialDueAt: string } | null;
    deadlineEvent: { id: string; editPolicy: string } | null;
    task: { id: string; title: string; officialDeadlineAt: string } | null;
  };
  expect(outcomeResult.replayed).toBe(false);
  expect(outcomeResult.outcome.eventId).toBe(event.id);
  expect(outcomeResult.event.status).toBe('adjourned');
  expect(outcomeResult.nextEvent?.id).toBe(outcomeResult.outcome.nextEventId);
  expect(outcomeResult.nextEvent?.startAt).toBe(expectedNextHearing);
  expect(outcomeResult.deadline?.id).toBe(outcomeResult.outcome.deadlineId);
  expect(outcomeResult.deadlineEvent?.id).toBe(outcomeResult.outcome.deadlineEventId);
  expect(outcomeResult.deadlineEvent?.editPolicy).toBe('LOCKED');
  expect(outcomeResult.task?.id).toBe(outcomeResult.outcome.taskId);
  expect(outcomeResult.task?.title).toBe(`Draft Pleadings / Submissions (${eventTitle})`);
  expect(outcomeResult.task?.officialDeadlineAt).toBe(expectedDeadline);
  expect(['QUEUED', 'RETRY_REQUIRED']).toContain(outcomeResult.calendarSyncStatus);
  await expect(page.getByRole('status').filter({ hasText: 'The court outcome and linked records are saved.' })).toBeVisible();

  const officialDayLabel = new Date(officialDeadlineDate).toLocaleDateString('en-KE', { dateStyle: 'full', timeZone: 'UTC' });
  await page.getByRole('button', { name: officialDayLabel, exact: true }).click();
  const deadlineCard = page.getByText(`FILING DEADLINE: ${filingTitle}`, { exact: true })
    .locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await expect(deadlineCard).toContainText('00:30');

  await page.reload();
  await page.getByRole('button', { name: 'agenda', exact: true }).click();
  const savedEventCard = page.getByText(eventTitle, { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  await expect(savedEventCard).toBeVisible();
  await expect(savedEventCard.getByRole('button', { name: 'Record Outcome', exact: true })).toHaveCount(0);
  await savedEventCard.getByRole('button', { name: 'Details', exact: true }).click();
  await expect(page.getByText(outcomeText, { exact: true })).toBeVisible();

  const reviewerContext = await browser.newContext({ timezoneId: 'Asia/Tokyo', baseURL: webBase });
  const reviewerSession = await createApiSession('documents.approver@example.test', process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!');
  const limitedSession = await createApiSession('documents.finance@example.test', process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!');
  try {
    const persistedEventsResponse = await reviewerSession.get(`${apiBase}/calendar/events?matterId=${encodeURIComponent(matter.id)}`, { timeout: 15_000 });
    expect(persistedEventsResponse.ok()).toBeTruthy();
    const persistedEvents = await persistedEventsResponse.json() as Array<{
      id: string;
      eventType: string;
      title: string;
      outcomeRecord?: { id: string; eventId: string; nextEventId: string | null; deadlineId: string | null; taskId: string | null } | null;
    }>;
    const persistedEvent = persistedEvents.find((candidate) => candidate.id === event.id);
    expect(persistedEvent?.outcomeRecord?.id).toBe(outcomeResult.outcome.id);
    expect(persistedEvents.some((candidate) => candidate.id === outcomeResult.nextEvent?.id && candidate.eventType === 'COURT')).toBeTruthy();
    expect(persistedEvents.some((candidate) => candidate.id === outcomeResult.deadlineEvent?.id && candidate.eventType === 'DEADLINE')).toBeTruthy();

    const persistedTasksResponse = await reviewerSession.get(`${apiBase}/tasks?matterId=${encodeURIComponent(matter.id)}`, { timeout: 15_000 });
    expect(persistedTasksResponse.ok()).toBeTruthy();
    const persistedTasks = await persistedTasksResponse.json() as Array<{ id: string; title: string; officialDeadlineAt: string | null }>;
    expect(persistedTasks.filter((candidate) => candidate.id === outcomeResult.task?.id)).toHaveLength(1);
    expect(persistedTasks.find((candidate) => candidate.id === outcomeResult.task?.id)?.officialDeadlineAt).toBe(expectedDeadline);

    const replayResponse = await postJson(reviewerSession, `/calendar/events/${event.id}/court-outcome`, submittedOutcome);
    expect(replayResponse.ok(), await replayResponse.text()).toBeTruthy();
    const replay = await replayResponse.json() as typeof outcomeResult;
    expect(replay.replayed).toBe(true);
    expect(replay.outcome.id).toBe(outcomeResult.outcome.id);
    expect(replay.nextEvent?.id).toBe(outcomeResult.nextEvent?.id);
    expect(replay.deadline?.id).toBe(outcomeResult.deadline?.id);
    expect(replay.task?.id).toBe(outcomeResult.task?.id);

    const deniedReplay = await postJson(limitedSession, `/calendar/events/${event.id}/court-outcome`, submittedOutcome);
    expect(deniedReplay.status()).toBe(403);

    const reviewerPage = await reviewerContext.newPage();
    await signInUser(
      reviewerPage,
      'documents.approver@example.test',
      process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!',
    );
    await reviewerPage.goto(`${webBase}/calendar`);
    await reviewerPage.getByRole('button', { name: 'agenda', exact: true }).click();
    const reviewerEventCard = reviewerPage.getByText(eventTitle, { exact: true }).locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
    await expect(reviewerEventCard).toBeVisible();
    await expect(reviewerEventCard).toContainText('09:00');
    await reviewerEventCard.getByRole('button', { name: 'Details', exact: true }).click();
    await expect(reviewerPage.getByText(outcomeText, { exact: true })).toBeVisible();
  } finally {
    await reviewerContext.close();
    await reviewerSession.dispose();
    await limitedSession.dispose();
  }
});
