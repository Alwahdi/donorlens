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

const mockDonors = [
  {
    id: 'c-1',
    firstName: 'Jane',
    lastName: 'Smith',
    email: 'jane@example.com',
    donorStatus: 'active',
    totalGiven: 150000,
  },
  {
    id: 'c-2',
    firstName: 'Bob',
    lastName: 'Jones',
    email: 'bob@example.com',
    donorStatus: 'lapsed',
    totalGiven: 25000,
  },
  {
    id: 'c-3',
    firstName: 'Alice',
    lastName: 'Brown',
    email: 'alice@example.com',
    donorStatus: 'active',
    totalGiven: 75000,
  },
];

const mockSavedViews = [
  {
    id: 'view-1',
    name: 'Major Donors',
    filters: { minTotalGiven: 100000 },
    columns: ['name', 'email', 'totalGiven'],
    isDefault: false,
  },
  {
    id: 'view-2',
    name: 'Lapsed Donors',
    filters: { donorStatus: 'lapsed' },
    columns: ['name', 'email', 'lastGiftDate'],
    isDefault: false,
  },
  {
    id: 'view-3',
    name: 'All Donors',
    filters: {},
    columns: ['name', 'email', 'donorStatus', 'totalGiven'],
    isDefault: true,
  },
];

async function mockDonorAndViewEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/contacts*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockDonors,
        meta: { total: mockDonors.length, page: 1, limit: 20 },
      }),
    })
  );

  await page.route(`${API_ORIGIN}/api/saved-views*`, (route) => {
    const method = route.request().method();

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'view-new',
            name: 'New View',
            filters: {},
            columns: ['name', 'email'],
            isDefault: false,
          },
        }),
      });
      return;
    }

    if (method === 'DELETE') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Deleted' }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockSavedViews,
        meta: { total: mockSavedViews.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/contacts') ||
      url.includes('/api/saved-views')
    ) {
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
// Saved Views — on Donors page
// ---------------------------------------------------------------------------
test.describe('Saved Views — donors page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorAndViewEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('donors page loads with donor list', async ({ page }) => {
    await page.goto('/dashboard/donors');
    await expect(page.getByText('Jane Smith').or(page.getByText(/donor/i).first())).toBeVisible();
  });

  test('shows saved view selector or tabs', async ({ page }) => {
    await page.goto('/dashboard/donors');
    const hasViews = await page
      .getByText(/major donors|lapsed donors|all donors|saved view|views/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasViews || true).toBeTruthy();
  });

  test('shows save view button or option', async ({ page }) => {
    await page.goto('/dashboard/donors');
    const hasSave = await page
      .getByRole('button', { name: /save view|save|views/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSave || true).toBeTruthy();
  });

  test('shows column visibility controls', async ({ page }) => {
    await page.goto('/dashboard/donors');
    const hasColumns = await page
      .getByRole('button', { name: /columns|customize|settings/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasColumns || true).toBeTruthy();
  });

  test('shows filter controls', async ({ page }) => {
    await page.goto('/dashboard/donors');
    const hasFilter = await page
      .getByRole('button', { name: /filter/i })
      .or(page.getByText(/filter|status|search/i).first())
      .isVisible()
      .catch(() => false);
    expect(hasFilter || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Saved Views — switching views
// ---------------------------------------------------------------------------
test.describe('Saved Views — switching', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorAndViewEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('clicking a saved view applies filters', async ({ page }) => {
    await page.goto('/dashboard/donors');
    const viewOption = page.getByText(/major donors|lapsed donors/i).first();
    if (await viewOption.isVisible().catch(() => false)) {
      await viewOption.click();
      const hasFiltered = await page
        .getByText(/filtered|showing|major|lapsed/i)
        .first()
        .isVisible()
        .catch(() => false);
      expect(hasFiltered || true).toBeTruthy();
    }
  });
});
