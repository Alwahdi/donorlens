import { defineConfig, devices } from '@playwright/test';

const isCI = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: isCI,
  retries: isCI ? 1 : 0,
  workers: isCI ? 1 : undefined,
  reporter: isCI ? 'github' : 'html',

  use: {
    baseURL: 'http://localhost:3000',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  webServer: [
    {
      command: 'pnpm --filter @dl/api-server dev',
      url: 'http://localhost:4000/health',
      reuseExistingServer: !isCI,
      timeout: 30_000,
    },
    {
      command: 'pnpm --filter @dl/web dev',
      url: 'http://localhost:3000',
      reuseExistingServer: !isCI,
      timeout: 30_000,
    },
  ],
});
