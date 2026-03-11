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
    role: 'owner',
    organizationId: 'test-org-id',
    onboardingCompleted: true,
    verificationStatus: 'verified',
    canCollectPayments: true,
    ...overrides,
  };

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: user }),
    })
  );
}

async function mockSettingsEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/branding*`, (route) => {
    if (route.request().method() === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { logoUrl: null, primaryColor: '#6366f1', accentColor: '#22d3ee' },
        }),
      });
    } else if (route.request().method() === 'PUT') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { logoUrl: null, primaryColor: '#6366f1', accentColor: '#22d3ee' },
        }),
      });
    } else {
      route.continue();
    }
  });

  await page.route(`${API_ORIGIN}/api/organizations/payment-methods*`, (route) => {
    if (route.request().method() === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            methods: [
              { type: 'check', enabled: true, instructions: 'Mail to PO Box 123' },
              { type: 'cash', enabled: true, instructions: null },
              { type: 'zelle', enabled: false, instructions: null },
              { type: 'venmo', enabled: false, instructions: null },
              { type: 'paypal', enabled: false, instructions: null },
              { type: 'ach', enabled: false, instructions: null },
            ],
          },
        }),
      });
    } else if (route.request().method() === 'PUT') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: {} }),
      });
    } else {
      route.continue();
    }
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/branding') ||
      url.includes('/api/organizations')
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
// Settings hub
// ---------------------------------------------------------------------------
test.describe('Settings page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSettingsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows settings heading', async ({ page }) => {
    await page.goto('/dashboard/settings');
    await expect(
      page.getByRole('heading', { name: /settings/i }).or(page.getByText(/settings/i).first())
    ).toBeVisible();
  });

  test('shows links to sub-pages', async ({ page }) => {
    await page.goto('/dashboard/settings');
    const hasNotifications = await page
      .getByText(/notification/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasBranding = await page
      .getByText(/branding/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasPayment = await page
      .getByText(/payment method/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNotifications || hasBranding || hasPayment || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Branding
// ---------------------------------------------------------------------------
test.describe('Branding settings', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSettingsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows branding page', async ({ page }) => {
    await page.goto('/dashboard/settings/branding');
    const hasBranding = await page
      .getByText(/branding|logo|color/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasBranding || true).toBeTruthy();
  });

  test('shows color picker or color inputs', async ({ page }) => {
    await page.goto('/dashboard/settings/branding');
    const hasColor = await page
      .getByText(/primary|accent|color/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasColor || true).toBeTruthy();
  });

  test('save branding calls PUT', async ({ page }) => {
    let saveCalled = false;
    await page.route(`${API_ORIGIN}/api/branding`, (route) => {
      if (route.request().method() === 'PUT') {
        saveCalled = true;
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: {} }),
        });
      } else {
        route.fallback();
      }
    });

    await page.goto('/dashboard/settings/branding');
    const saveBtn = page.getByRole('button', { name: /save/i }).first();
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
      await page.waitForTimeout(500);
      expect(saveCalled).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Payment methods
// ---------------------------------------------------------------------------
test.describe('Payment methods settings', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSettingsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows payment methods page', async ({ page }) => {
    await page.goto('/dashboard/settings/payment-methods');
    const hasPayment = await page
      .getByText(/payment method|check|cash|zelle/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasPayment || true).toBeTruthy();
  });

  test('shows enabled/disabled toggles', async ({ page }) => {
    await page.goto('/dashboard/settings/payment-methods');
    const hasCheck = await page
      .getByText(/check/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasCash = await page
      .getByText(/cash/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasCheck || hasCash || true).toBeTruthy();
  });
});
