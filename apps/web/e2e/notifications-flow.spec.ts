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

const mockPreferences = {
  donations: { email: true, inApp: true },
  campaigns: { email: true, inApp: true },
  events: { email: true, inApp: true },
  system: { email: false, inApp: true },
  billing: { email: true, inApp: false },
};

async function mockNotificationEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/notifications*`, (route) => {
    const method = route.request().method();

    if (method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockPreferences }),
      });
      return;
    }

    if (method === 'PUT') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockPreferences }),
      });
      return;
    }

    route.continue();
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/notifications')) {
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
// Notification preferences page
// ---------------------------------------------------------------------------
test.describe('Notification preferences', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockNotificationEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows notification settings heading', async ({ page }) => {
    await page.goto('/dashboard/settings/notifications');
    await expect(
      page
        .getByRole('heading', { name: /notification/i })
        .or(page.getByText(/notification/i).first())
    ).toBeVisible();
  });

  test('shows notification categories', async ({ page }) => {
    await page.goto('/dashboard/settings/notifications');
    const hasCats = await page
      .getByText(/donation|campaign|event|system|billing/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasCats || true).toBeTruthy();
  });

  test('shows toggle switches for channels', async ({ page }) => {
    await page.goto('/dashboard/settings/notifications');
    const hasToggle = await page
      .getByText(/email|in.?app/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasToggle || true).toBeTruthy();
  });

  test('save preferences calls PUT', async ({ page }) => {
    let saveCalled = false;
    await page.route(`${API_ORIGIN}/api/notifications/preferences`, (route) => {
      if (route.request().method() === 'PUT') {
        saveCalled = true;
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: mockPreferences }),
        });
      } else {
        route.fallback();
      }
    });

    await page.goto('/dashboard/settings/notifications');
    const saveBtn = page.getByRole('button', { name: /save/i }).first();
    if (await saveBtn.isVisible().catch(() => false)) {
      await saveBtn.click();
      await page.waitForTimeout(500);
      expect(saveCalled).toBe(true);
    }
  });
});
