import { defineConfig, devices } from '@playwright/test';
import { BRIEF_SERVER_ENV, MOCK_TELEGRAM_PORT, MOCK_TELEGRAM_URL, TELEGRAM_DOWN, TEST_SECRETS } from './tests/e2e/support/brief-env';

/* Port convention: 3000 belongs to `next dev`. E2E serves the production build with `next start`
   on E2E_PORT (default 3400); `npm run test:e2e` builds first, `npm run test:e2e:only` reuses the build. */
const PORT = Number(process.env.E2E_PORT || 3400);
const BASE_URL = `http://localhost:${PORT}`;
const CI = !!process.env.CI;
// a number or a share of CPU cores: E2E_WORKERS=2, E2E_WORKERS=50% (Playwright takes a count only as a number)
const WORKERS = process.env.E2E_WORKERS;

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  forbidOnly: CI,
  retries: CI ? 1 : 0,
  workers: WORKERS ? (/^\d+$/.test(WORKERS) ? Number(WORKERS) : WORKERS) : 4,
  reporter: [['list'], ['html', { open: 'never' }]],

  snapshotPathTemplate: '{testDir}/__snapshots__/{testFilePath}/{arg}{-projectName}{-platform}{ext}',
  expect: {
    toHaveScreenshot: { animations: 'disabled', caret: 'hide', maxDiffPixelRatio: 0.01 },
  },

  use: {
    baseURL: BASE_URL,
    channel: 'chrome', // the installed Google Chrome, no downloaded browsers
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    trace: 'retain-on-first-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'mobile',
      use: {
        ...devices['Pixel 7'],
        viewport: { width: 390, height: 844 },
        screen: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        isMobile: true,
        hasTouch: true,
      },
    },
  ],

  webServer: [
    {
      // the Telegram Bot API stand-in (tests/e2e/support/mock-telegram.mjs): the brief form delivers here
      command: 'node tests/e2e/support/mock-telegram.mjs',
      url: `${MOCK_TELEGRAM_URL}/__health`,
      reuseExistingServer: true,
      env: { MOCK_TELEGRAM_PORT: String(MOCK_TELEGRAM_PORT), MOCK_TELEGRAM_TOKEN: TEST_SECRETS.TELEGRAM_BOT_TOKEN, MOCK_TELEGRAM_DOWN: TELEGRAM_DOWN },
      stdout: 'ignore',
      stderr: 'pipe',
    },
    {
      command: `npx next start -p ${PORT}`,
      url: BASE_URL,
      reuseExistingServer: true,
      timeout: 120_000,
      // fake secrets of the brief form and the mock as the Bot API (tests/e2e/support/brief-env.ts)
      // CASE_FIXTURES: the case-page templates at /test-fixtures/case/<id> (src/app/[locale]/test-fixtures), e2e only
      env: { ...BRIEF_SERVER_ENV, CASE_FIXTURES: '1' },
      stdout: 'ignore',
      stderr: 'pipe',
    },
  ],
});
