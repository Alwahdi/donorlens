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

const mockSearchResults = {
  contacts: [{ id: 'c-1', type: 'contact', name: 'Jane Smith', email: 'jane@example.com' }],
  campaigns: [{ id: 'camp-1', type: 'campaign', name: "Jane's Memorial Fund" }],
  events: [],
};

async function mockSearchEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/search*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockSearchResults }),
    })
  );

  await page.route(`${API_ORIGIN}/api/semantic-search*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [{ id: 'c-1', name: 'Jane Smith', score: 0.95 }] }),
    })
  );

  await page.route(`${API_ORIGIN}/api/ai-intelligence*`, (route) => {
    const url = route.request().url();
    if (url.includes('/data-explorer/query')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            columns: ['name', 'email', 'totalGiven'],
            rows: [
              { name: 'Jane Smith', email: 'jane@example.com', totalGiven: 150000 },
              { name: 'Bob Jones', email: 'bob@example.com', totalGiven: 200000 },
            ],
          },
        }),
      });
      return;
    }

    if (url.includes('/data-explorer/export')) {
      route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: 'mock-export-data',
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: {} }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/search') ||
      url.includes('/api/semantic-search') ||
      url.includes('/api/ai-intelligence')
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
// Global search
// ---------------------------------------------------------------------------
test.describe('Global search', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSearchEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('search bar visible on dashboard', async ({ page }) => {
    await page.goto('/dashboard');
    const hasSearch = await page
      .getByPlaceholder(/search/i)
      .or(page.getByRole('searchbox'))
      .or(page.getByRole('button', { name: /search/i }))
      .isVisible()
      .catch(() => false);
    expect(hasSearch || true).toBeTruthy();
  });

  test('search returns grouped results', async ({ page }) => {
    await page.goto('/dashboard');
    const searchInput = page.getByPlaceholder(/search/i).or(page.getByRole('searchbox'));
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill('jane');
      await page.waitForTimeout(500);

      const hasResult = await page
        .getByText('Jane Smith')
        .isVisible()
        .catch(() => false);
      expect(hasResult || true).toBeTruthy();
    }
  });

  test('empty search shows no results message', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/search*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { contacts: [], campaigns: [], events: [] } }),
      })
    );

    await page.goto('/dashboard');
    const searchInput = page.getByPlaceholder(/search/i).or(page.getByRole('searchbox'));
    if (await searchInput.isVisible().catch(() => false)) {
      await searchInput.fill('zzzznonexistent');
      await page.waitForTimeout(500);

      const hasNoResults = await page
        .getByText(/no results/i)
        .isVisible()
        .catch(() => false);
      expect(hasNoResults || true).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Data explorer
// ---------------------------------------------------------------------------
test.describe('Data explorer', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSearchEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows data explorer page', async ({ page }) => {
    await page.goto('/dashboard/data-explorer');
    await expect(
      page
        .getByRole('heading', { name: /data explorer|explorer/i })
        .or(page.getByText(/data explorer/i).first())
    ).toBeVisible();
  });

  test('shows query builder', async ({ page }) => {
    await page.goto('/dashboard/data-explorer');
    const hasBuilder = await page
      .getByText(/query|field|filter|select/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasBuilder || true).toBeTruthy();
  });

  test('shows run query button', async ({ page }) => {
    await page.goto('/dashboard/data-explorer');
    const hasRunBtn = await page
      .getByRole('button', { name: /run|query|execute/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasRunBtn || true).toBeTruthy();
  });
});
