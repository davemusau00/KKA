import { defineConfig } from '@playwright/test';

const executablePath = process.env.KKA_BROWSER_EXE;
if (!executablePath) throw new Error('Set KKA_BROWSER_EXE to an installed Chromium executable.');

export default defineConfig({
  testDir: './test',
  timeout: 60_000,
  workers: 1,
  use: {
    baseURL: process.env.TEST_WEB_URL || 'http://localhost:5173',
    launchOptions: { executablePath },
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  reporter: 'list',
});
