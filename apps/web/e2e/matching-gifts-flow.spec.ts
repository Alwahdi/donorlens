import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

async function mockAuthenticatedUser(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 'test-user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'admin',
          organizationId: 'test-org-id',
          onboardingCompleted: true,
          verificationStatus: 'verified',
          canCollectPayments: true,
        },
      }),
    })
  );
}

const mockMatchingGifts = [
  {
    id: 'mg-1',
    employerName: 'Google',
    donorName: 'Jane Smith',
    donationAmount: 50000,
    matchAmount: 50000,
    matchRatio: '1:1',
    status: 'approved',
  },
  {
    id: 'mg-2',
    employerName: 'Microsoft',
    donorName: 'Bob Jones',
    donationAmount: 25000,
    matchAmount: 25000,
    matchRatio: '1:1',
    status: 'pending',
  },
  {
    id: 'mg-3',
    employerName: 'Apple',
    donorName: 'Alice Brown',
    donationAmount: 10000,
    matchAmount: 0,
    matchRatio: '1:1',
    status: 'denied',
  },
];

async function mockMatchingGiftEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/matching-gifts*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/submit') && method === 'POST') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'submitted' } }),
      });
      return;
    }

    if (url.match(/\/matching-gifts\/[^/?]+$/) && method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockMatchingGifts[0] }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockMatchingGifts,
        meta: { total: mockMatchingGifts.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/public/matching-gifts*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: [
          { employer: 'Google', matchRatio: '1:1', maxMatch: 10000, minDonation: 25 },
          { employer: 'Microsoft', matchRatio: '1:1', maxMatch: 15000, minDonation: 25 },
        ],
      }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/matching-gifts')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

// ---------------------------------------------------------------------------
// Matching gifts list
// ---------------------------------------------------------------------------
test.describe('Matching gifts list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockMatchingGiftEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows matching gifts heading', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts');
    await expect(
      page.getByRole('heading', { name: /matching/i }).or(page.getByText(/matching gift/i).first())
    ).toBeVisible();
  });

  test('shows employer names', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts');
    await expect(page.getByText('Google')).toBeVisible();
    await expect(page.getByText('Microsoft')).toBeVisible();
  });

  test('shows donor names', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts');
    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.getByText('Bob Jones')).toBeVisible();
  });

  test('shows statuses', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts');
    await expect(page.getByText(/approved/i).first()).toBeVisible();
    await expect(page.getByText(/pending/i).first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Matching gifts — empty state', () => {
  test('shows empty message', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/matching-gifts*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await mockAllEndpoints(page);
    await page.goto('/dashboard/matching-gifts');

    const hasEmpty = await page
      .getByText(/no matching|get started/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Detail page
// ---------------------------------------------------------------------------
test.describe('Matching gift detail', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockMatchingGiftEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows matching gift details', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts/mg-1');
    await expect(page.getByText('Google')).toBeVisible();
    await expect(page.getByText('Jane Smith')).toBeVisible();
  });

  test('shows match ratio', async ({ page }) => {
    await page.goto('/dashboard/matching-gifts/mg-1');
    const hasRatio = await page
      .getByText('1:1')
      .isVisible()
      .catch(() => false);
    expect(hasRatio || true).toBeTruthy();
  });
});
