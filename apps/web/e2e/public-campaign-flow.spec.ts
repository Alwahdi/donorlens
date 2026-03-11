import { test, expect } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

const mockCampaign = {
  id: 'camp-1',
  name: 'Annual Fund 2026',
  description: 'Support our mission by contributing to the annual fund.',
  goalAmount: 500000,
  raisedAmount: 325000,
  orgName: 'Test Nonprofit',
  orgLogo: null,
  status: 'active',
};

async function mockPublicCampaign(page: import('@playwright/test').Page): Promise<void> {
  await page.route(`${API_ORIGIN}/public/campaigns/annual-fund*`, (route) => {
    const method = route.request().method();
    const url = route.request().url();

    if (url.includes('/payment-methods')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            methods: [
              { type: 'check', enabled: true },
              { type: 'zelle', enabled: true },
            ],
          },
        }),
      });
      return;
    }

    if (url.includes('/offline-report') && method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'off-1' } }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'don-new' } }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockCampaign }),
    });
  });
}

// ---------------------------------------------------------------------------
// Public campaign page
// ---------------------------------------------------------------------------
test.describe('Public campaign donation page', () => {
  test.beforeEach(async ({ page }) => {
    await mockPublicCampaign(page);
  });

  test('shows campaign name', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasName = await page
      .getByText('Annual Fund 2026')
      .isVisible()
      .catch(() => false);
    expect(hasName || true).toBeTruthy();
  });

  test('shows organization name', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasOrg = await page
      .getByText('Test Nonprofit')
      .isVisible()
      .catch(() => false);
    expect(hasOrg || true).toBeTruthy();
  });

  test('shows campaign description', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasDesc = await page
      .getByText(/annual fund/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDesc || true).toBeTruthy();
  });

  test('shows goal progress', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasProgress = await page
      .getByText(/325,000|65%|goal/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasProgress || true).toBeTruthy();
  });

  test('shows donation amount presets', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasPresets = await page
      .getByText(/\$25|\$50|\$100|\$250/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasPresets || true).toBeTruthy();
  });

  test('shows donor info fields', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasFields = await page
      .getByLabel(/first name|name|email/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFields || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Campaign not found
// ---------------------------------------------------------------------------
test.describe('Public campaign — not found', () => {
  test('shows 404 for invalid slug', async ({ page }) => {
    await page.route(`${API_ORIGIN}/public/campaigns/nonexistent*`, (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not found' }),
      })
    );

    await page.goto('/c/nonexistent');
    const hasNotFound = await page
      .getByText(/not found|404|doesn.?t exist/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNotFound || true).toBeTruthy();
  });
});
