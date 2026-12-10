import { expect, type APIRequestContext, type Page, type Response } from '@playwright/test';

export async function authenticateApiSession(client: APIRequestContext, apiBase: string, email: string) {
  const csrf = await client.get(`${apiBase}/auth/csrf`);
  expect(csrf.ok()).toBeTruthy();
  const { token } = await csrf.json() as { token: string };
  const login = await client.post(`${apiBase}/auth/login`, {
    headers: { 'X-CSRF-Token': token },
    data: { email, password: process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!' },
  });
  expect(login.status(), await login.text()).toBe(201);
}

export async function signInUser(page: Page, email: string, password: string) {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  const loginResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith('/auth/login') && response.request().method() === 'POST',
    { timeout: 15_000 }
  );
  const onboardingLoaded = waitForOnboarding(page);
  await page.getByRole('button', { name: 'Sign In with Session Cookie' }).click();

  const authenticated = await loginResponse;
  expect(authenticated.status(), `Login failed for ${email}: ${await authenticated.text()}`).toBe(201);
  await postponeOptionalOnboarding(page, await onboardingLoaded);
}

export async function openAuthenticatedWorkspace(page: Page, url: string) {
  const [onboarding] = await Promise.all([waitForOnboarding(page), page.goto(url)]);
  await postponeOptionalOnboarding(page, onboarding);
}

function waitForOnboarding(page: Page) {
  return page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith('/auth/onboarding') && response.request().method() === 'GET',
    { timeout: 15_000 },
  );
}

async function postponeOptionalOnboarding(page: Page, response: Response) {
  expect(response.ok(), await response.text()).toBeTruthy();
  const state = await response.json() as { status: string; dismissedUntil: string | null };
  const onboarding = page.locator('[role="dialog"][aria-labelledby="onboarding-title"]');
  const dismissedUntil = state.dismissedUntil ? new Date(state.dismissedUntil).getTime() : 0;
  if (state.status !== 'COMPLETED' && dismissedUntil <= Date.now()) {
    await expect(onboarding).toBeVisible();
    await onboarding.getByRole('button', { name: 'Do this later', exact: true }).click();
    await expect(onboarding).toHaveCount(0);
  }
}

export function signInSeedAdmin(page: Page) {
  return signInUser(
    page,
    process.env.SEED_ADMIN_EMAIL || 'documents.admin@example.test',
    process.env.SEED_ADMIN_PASSWORD || 'Kka-Documents-Test-2026!'
  );
}
