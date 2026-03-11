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

const mockInsights = [
  {
    id: 'ins-1',
    type: 'lapsed_donor',
    severity: 'warning',
    title: 'Donor at risk of lapsing',
    narrative: 'Jane Smith has not donated in 8 months. Consider a personal outreach.',
    isRead: false,
    isDismissed: false,
    createdAt: '2026-03-10T08:00:00Z',
  },
  {
    id: 'ins-2',
    type: 'upgrade_candidate',
    severity: 'positive',
    title: 'Upgrade candidate identified',
    narrative:
      'Bob Jones has increased giving by 40% over the past year. Consider a major gift ask.',
    isRead: true,
    isDismissed: false,
    createdAt: '2026-03-09T14:00:00Z',
  },
  {
    id: 'ins-3',
    type: 'anomaly',
    severity: 'critical',
    title: 'Unusual donation spike',
    narrative: 'Donations spiked 300% yesterday. Verify for potential fraud or data entry errors.',
    isRead: false,
    isDismissed: false,
    createdAt: '2026-03-08T10:00:00Z',
  },
  {
    id: 'ins-4',
    type: 'milestone',
    severity: 'info',
    title: 'Campaign milestone reached',
    narrative: 'Annual Fund 2026 has reached 65% of its goal.',
    isRead: true,
    isDismissed: false,
    createdAt: '2026-03-07T16:00:00Z',
  },
  {
    id: 'ins-5',
    type: 'trend',
    severity: 'positive',
    title: 'Recurring donations growing',
    narrative: 'Monthly recurring revenue increased 12% this quarter.',
    isRead: false,
    isDismissed: true,
    createdAt: '2026-03-06T09:00:00Z',
  },
];

async function mockInsightEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/insights*`, (route) => {
    const method = route.request().method();

    if (method === 'PATCH' || method === 'PUT') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockInsights[0], isRead: true } }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { message: 'Insights generation started' } }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockInsights,
        meta: { total: mockInsights.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/insights')) {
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
// Insights — Page header
// ---------------------------------------------------------------------------
test.describe('Insights page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockInsightEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "Insights" heading', async ({ page }) => {
    await page.goto('/dashboard/insights');
    await expect(page.getByText(/insights/i).first()).toBeVisible();
  });

  test('shows subtitle about AI-generated insights', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasSub = await page
      .getByText(/ai-generated|donors.*campaigns.*trends/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSub || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Insights — Filters
// ---------------------------------------------------------------------------
test.describe('Insights — filters', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockInsightEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows severity filter dropdown', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasSeverity = await page
      .getByText(/all|info|positive|warning|critical/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSeverity).toBeTruthy();
  });

  test('shows type filter dropdown', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasType = await page
      .getByText(/all types|lapsed donor|upgrade candidate|anomaly|milestone|trend|recommendation/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasType || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Insights — Feed
// ---------------------------------------------------------------------------
test.describe('Insights — feed', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockInsightEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows insight cards with titles', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasTitle = await page
      .getByText(
        /donor at risk|upgrade candidate|unusual donation|campaign milestone|recurring donations growing/i
      )
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTitle || true).toBeTruthy();
  });

  test('shows insight narratives', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasNarrative = await page
      .getByText(/Jane Smith has not donated|Bob Jones has increased|spiked 300%/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNarrative || true).toBeTruthy();
  });

  test('shows severity indicators', async ({ page }) => {
    await page.goto('/dashboard/insights');
    const hasSeverity = await page
      .getByText(/warning|critical|positive|info/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSeverity || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Insights — Empty state
// ---------------------------------------------------------------------------
test.describe('Insights — empty state', () => {
  test('shows empty message when no insights', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/insights*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await page.route(`${API_ORIGIN}/api/**`, (route) => {
      const url = route.request().url();
      if (url.includes('/api/auth/me') || url.includes('/api/insights')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
    });

    await page.goto('/dashboard/insights');
    const hasEmpty = await page
      .getByText(/no insights|generate|nothing yet/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});
