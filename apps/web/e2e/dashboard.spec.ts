import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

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

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: user }),
    });
  });
}

async function mockEmptyList(page: Page, urlPattern: string): Promise<void> {
  await page.route(urlPattern, (route) => {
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
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe('Dashboard — authenticated', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockEmptyList(page, `${API_ORIGIN}/api/contacts*`);
    await mockEmptyList(page, `${API_ORIGIN}/api/campaigns*`);
    await mockEmptyList(page, `${API_ORIGIN}/api/events*`);
    await mockEmptyList(page, `${API_ORIGIN}/api/donations*`);
  });

  test('shows dashboard navigation links when authenticated', async ({ page }) => {
    await page.goto('/dashboard');
    await expect(page.getByRole('link', { name: /donors/i })).toBeVisible();
    await expect(page.getByRole('link', { name: /campaigns/i })).toBeVisible();
  });

  test('shows donors page with "Add Donor" button', async ({ page }) => {
    await page.goto('/dashboard/donors');
    await expect(page.getByRole('button', { name: /add donor/i })).toBeVisible();
  });

  test('shows campaigns page with create campaign button', async ({ page }) => {
    await page.goto('/dashboard/campaigns');
    // Allow either button or link with create/new campaign label
    const createBtn = page
      .getByRole('button', { name: /create campaign|new campaign/i })
      .or(page.getByRole('link', { name: /create campaign|new campaign/i }));
    await expect(createBtn.first()).toBeVisible();
  });
});
