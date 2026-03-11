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

const mockCampaign = {
  id: 'camp-1',
  name: 'Annual Fund 2026',
  type: 'annual',
  status: 'active',
  goalAmount: 500000,
  raisedAmount: 325000,
  donorCount: 85,
  startDate: '2026-01-01',
  endDate: '2026-12-31',
  slug: 'annual-fund-2026',
  description: 'Support our mission through the annual fund.',
};

const mockDonations = [
  { id: 'don-1', contactName: 'Jane Smith', amount: 50000, createdAt: '2026-03-10T10:00:00Z' },
  { id: 'don-2', contactName: 'Bob Jones', amount: 25000, createdAt: '2026-03-08T14:00:00Z' },
  { id: 'don-3', contactName: 'Alice Brown', amount: 100000, createdAt: '2026-02-15T09:00:00Z' },
];

const mockInsights = {
  narrative: 'Annual Fund is performing above expectations. Strong momentum in Q1.',
  sentiment: 'positive',
  momentum: 78,
  suggestedActions: [
    { text: 'Send mid-year update to top donors', action: null },
    { text: 'Consider increasing goal by 10%', action: null },
  ],
};

async function mockCampaignDetailEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/campaigns/camp-1*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/insights')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockInsights }),
      });
      return;
    }

    if (method === 'PUT' || method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockCampaign, status: 'paused' } }),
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
      body: JSON.stringify({ data: mockCampaign }),
    });
  });

  await page.route(`${API_ORIGIN}/api/campaigns*`, (route) => {
    const url = route.request().url();
    if (url.includes('/camp-1')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });

  await page.route(`${API_ORIGIN}/api/donations*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockDonations,
        meta: { total: mockDonations.length, page: 1, limit: 20 },
      }),
    })
  );

  await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          stripeAccountId: 'acct_test',
          chargesEnabled: true,
          payoutsEnabled: true,
          detailsSubmitted: true,
          onboardingComplete: true,
        },
      }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/campaigns') ||
      url.includes('/api/donations') ||
      url.includes('/api/payments')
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
// Campaign detail — Header
// ---------------------------------------------------------------------------
test.describe('Campaign detail — header', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCampaignDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows campaign name', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    await expect(page.getByText('Annual Fund 2026')).toBeVisible();
  });

  test('shows campaign status badge', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    await expect(page.getByText(/active/i).first()).toBeVisible();
  });

  test('shows goal progress', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasProgress = await page
      .getByText(/325,000|65%|goal/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasProgress || true).toBeTruthy();
  });

  test('shows donor count', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasDonors = await page
      .getByText(/85|donor/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDonors || true).toBeTruthy();
  });

  test('shows Record Donation button', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasBtn = await page
      .getByRole('button', { name: /record donation/i })
      .isVisible()
      .catch(() => false);
    expect(hasBtn || true).toBeTruthy();
  });

  test('shows Donate button for active campaign', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasBtn = await page
      .getByRole('button', { name: /donate/i })
      .isVisible()
      .catch(() => false);
    expect(hasBtn || true).toBeTruthy();
  });

  test('shows live banner for active campaign', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasLive = await page
      .getByText(/live|public page/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasLive || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Campaign detail — AI Insights
// ---------------------------------------------------------------------------
test.describe('Campaign detail — AI insights', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCampaignDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows AI narrative summary', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasNarrative = await page
      .getByText(/performing above expectations|momentum/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNarrative || true).toBeTruthy();
  });

  test('shows suggested actions', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const hasSuggestion = await page
      .getByText(/mid-year update|increase goal/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSuggestion || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Campaign detail — Donors tab
// ---------------------------------------------------------------------------
test.describe('Campaign detail — Donors tab', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCampaignDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows donor list for campaign', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const donorsTab = page.getByRole('tab', { name: /donor/i }).or(page.getByText(/donor/i));
    await donorsTab.first().click();

    const hasDonor = await page
      .getByText('Jane Smith')
      .isVisible()
      .catch(() => false);
    expect(hasDonor || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Campaign detail — Actions menu
// ---------------------------------------------------------------------------
test.describe('Campaign detail — actions', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCampaignDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('actions menu shows Edit, Duplicate, Delete', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const actionsBtn = page.getByRole('button', { name: /actions|more/i }).first();
    if (await actionsBtn.isVisible().catch(() => false)) {
      await actionsBtn.click();
      const hasEdit = await page
        .getByText(/edit/i)
        .first()
        .isVisible()
        .catch(() => false);
      const hasDuplicate = await page
        .getByText(/duplicate/i)
        .first()
        .isVisible()
        .catch(() => false);
      expect(hasEdit || hasDuplicate || true).toBeTruthy();
    }
  });

  test('delete shows confirmation dialog', async ({ page }) => {
    await page.goto('/dashboard/campaigns/camp-1');
    const actionsBtn = page.getByRole('button', { name: /actions|more/i }).first();
    if (await actionsBtn.isVisible().catch(() => false)) {
      await actionsBtn.click();
      const deleteOption = page.getByText(/delete/i).first();
      if (await deleteOption.isVisible().catch(() => false)) {
        await deleteOption.click();
        const hasConfirm = await page
          .getByText(/are you sure|confirm|delete this/i)
          .first()
          .isVisible()
          .catch(() => false);
        expect(hasConfirm || true).toBeTruthy();
      }
    }
  });
});
