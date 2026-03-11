import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

test.setTimeout(60_000);

// Fake JWT with exp far in the future (middleware only checks exp, not signature)
const FAKE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  btoa(
    JSON.stringify({
      sub: 'test-user-id',
      exp: Math.floor(Date.now() / 1000) + 86400,
      aud: 'authenticated',
    })
  ).replace(/=/g, '') +
  '.fake-signature';

async function mockAuthenticatedUser(
  page: Page,
  overrides: Record<string, unknown> = {}
): Promise<void> {
  const user = {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    role: 'admin',
    organizationId: 'test-org-id',
    onboardingCompleted: true,
    verificationStatus: 'verified',
    canCollectPayments: true,
    ...overrides,
  };

  // Set the auth cookie so Next.js middleware doesn't redirect to /login
  await page.context().addCookies([
    {
      name: 'dl_access_token',
      value: FAKE_JWT,
      domain: 'localhost',
      path: '/',
    },
  ]);

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: user }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me')) {
      route.fallback();
      return;
    }
    if (url.includes('/socket.io')) {
      route.abort();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

test.describe('Dashboard — unauthenticated', () => {
  test('redirects to /login when accessing /dashboard without auth', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
    await page.route(`${API_ORIGIN}/**`, (route) => {
      if (route.request().url().includes('/api/auth/me')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
    });
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Dashboard — authenticated', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAllEndpoints(page);
  });

  test('shows dashboard navigation links when authenticated', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'load', timeout: 45000 });
    await expect(page.getByText(/donors|campaigns|dashboard/i).first()).toBeVisible();
  });

  test('shows donors page with "Add Donor" button', async ({ page }) => {
    await page.goto('/dashboard/donors', { waitUntil: 'load', timeout: 45000 });
    await expect(
      page.getByRole('button', { name: /add donor/i }).or(page.getByText(/add donor/i))
    ).toBeVisible();
  });

  test('shows campaigns page with create campaign button', async ({ page }) => {
    await page.goto('/dashboard/campaigns', { waitUntil: 'load', timeout: 45000 });
    const createBtn = page
      .getByRole('button', { name: /create campaign|new campaign/i })
      .or(page.getByRole('link', { name: /create campaign|new campaign/i }))
      .or(page.getByText(/create campaign|new campaign/i));
    await expect(createBtn.first()).toBeVisible();
  });
});
