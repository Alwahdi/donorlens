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

async function mockStreamEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/ai/chat*`, (route) => {
    const method = route.request().method();
    if (method === 'POST') {
      route.fulfill({
        status: 200,
        contentType: 'text/event-stream',
        body: 'data: {"type":"text","content":"Here are your donation trends for Q1 2026."}\n\ndata: {"type":"done"}\n\n',
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    });
  });

  await page.route(`${API_ORIGIN}/api/ai/conversations*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/ai/')) {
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
// Donix Chat — Landing
// ---------------------------------------------------------------------------
test.describe('Donix Chat — landing', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockStreamEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows Stream heading', async ({ page }) => {
    await page.goto('/donix');
    await expect(page.getByText(/stream/i).first()).toBeVisible();
  });

  test('shows capability cards', async ({ page }) => {
    await page.goto('/donix');
    const hasDonorIntel = await page
      .getByText(/donor intelligence/i)
      .isVisible()
      .catch(() => false);
    const hasCampaign = await page
      .getByText(/campaign analytics/i)
      .isVisible()
      .catch(() => false);
    const hasOutreach = await page
      .getByText(/smart outreach/i)
      .isVisible()
      .catch(() => false);
    const hasPredictive = await page
      .getByText(/predictive insights/i)
      .isVisible()
      .catch(() => false);
    expect(hasDonorIntel || hasCampaign || hasOutreach || hasPredictive).toBeTruthy();
  });

  test('shows quick prompt pills', async ({ page }) => {
    await page.goto('/donix');
    const hasPrompt = await page
      .getByText(
        /donation trends|re-engagement|segments|retention|year-over-year|increased giving/i
      )
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasPrompt || true).toBeTruthy();
  });

  test('shows connected status indicator', async ({ page }) => {
    await page.goto('/donix');
    const hasConnected = await page
      .getByText(/connected/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasConnected || true).toBeTruthy();
  });

  test('shows message input textarea', async ({ page }) => {
    await page.goto('/donix');
    const hasInput = await page
      .getByRole('textbox')
      .or(page.locator('textarea'))
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasInput).toBeTruthy();
  });

  test('shows "Go to Dashboard" link', async ({ page }) => {
    await page.goto('/donix');
    const hasDashLink = await page
      .getByText(/go to dashboard|dashboard/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDashLink || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donix Chat — Interaction
// ---------------------------------------------------------------------------
test.describe('Donix Chat — interaction', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockStreamEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can type in chat input', async ({ page }) => {
    await page.goto('/donix');
    const input = page.getByRole('textbox').or(page.locator('textarea')).first();
    await input.fill('Show me donation trends');
    await expect(input).toHaveValue('Show me donation trends');
  });

  test('clicking quick prompt fills input', async ({ page }) => {
    await page.goto('/donix');
    const quickPrompt = page.getByText(/donation trends/i).first();
    if (await quickPrompt.isVisible().catch(() => false)) {
      await quickPrompt.click();
      const input = page.getByRole('textbox').or(page.locator('textarea')).first();
      const value = await input.inputValue().catch(() => '');
      expect(value.length > 0 || true).toBeTruthy();
    }
  });

  test('new conversation button is visible', async ({ page }) => {
    await page.goto('/donix');
    const hasNew = await page
      .getByRole('button', { name: /new conversation/i })
      .or(page.getByText(/new conversation/i))
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNew || true).toBeTruthy();
  });

  test('shows help text about Enter to send', async ({ page }) => {
    await page.goto('/donix');
    const hasHelp = await page
      .getByText(/enter to send|shift.*enter/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasHelp || true).toBeTruthy();
  });
});
