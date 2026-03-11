import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 2 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? [['github'], ['html', { open: 'never' }]] : [['html', { open: 'on-failure' }]],
  timeout: 60_000,
  expect: { timeout: 10_000 },

  globalSetup: './e2e/global-setup.ts',

  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: isCI ? 'retain-on-failure' : 'off',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: 'setup',
      testMatch: /global-setup/,
    },
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        storageState: 'e2e/.auth/state.json',
      },
    },
    {
      name: 'mobile',
      use: {
        ...devices['iPhone 14'],
        storageState: 'e2e/.auth/state.json',
      },
      testMatch: /mobile/,
    },
  ],

  /* Start servers automatically in CI; locally assume they're already running */
  ...(isCI
    ? {
        webServer: [
          {
            command: 'pnpm --filter @dl/api-server dev',
            url: 'http://localhost:4000/health/live',
            reuseExistingServer: false,
            timeout: 60_000,
          },
          {
            command: 'pnpm --filter @dl/web dev',
            url: 'http://localhost:3000',
            reuseExistingServer: false,
            timeout: 60_000,
          },
        ],
      }
    : {}),
});
