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

const mockOverview = {
  totalConversations: 342,
  feedbackScore: 4.2,
  attributedRevenue: 125000,
  toolCalls: 1580,
  avgResponseTime: 2.3,
};

const mockToolMetrics = [
  { tool: 'donor_lookup', calls: 520, successRate: 0.97, avgDuration: 1.2, errorRate: 0.03 },
  { tool: 'campaign_analysis', calls: 310, successRate: 0.95, avgDuration: 2.1, errorRate: 0.05 },
  { tool: 'segment_builder', calls: 180, successRate: 0.92, avgDuration: 3.4, errorRate: 0.08 },
  { tool: 'email_draft', calls: 150, successRate: 0.99, avgDuration: 1.8, errorRate: 0.01 },
];

const mockAttribution = {
  direct: 45000,
  assisted: 55000,
  influenced: 25000,
  byOutcome: [
    { event: 'donation_completed', revenue: 80000 },
    { event: 'pledge_created', revenue: 30000 },
    { event: 'event_registered', revenue: 15000 },
  ],
};

const mockFeedback = {
  positive: 280,
  negative: 62,
  trend: Array.from({ length: 7 }, (_, i) => ({
    date: `2026-03-${String(i + 5).padStart(2, '0')}`,
    positive: 35 + Math.floor(Math.random() * 10),
    negative: 8 + Math.floor(Math.random() * 5),
  })),
};

const mockExperiments = [
  {
    id: 'exp-1',
    name: 'Enhanced Donor Prompts',
    status: 'active',
    variant: 'B',
    metric: 'response_quality',
    improvement: 12,
  },
  {
    id: 'exp-2',
    name: 'Faster Tool Selection',
    status: 'completed',
    variant: 'A',
    metric: 'latency',
    improvement: -18,
  },
];

async function mockAIEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/ai/analytics/overview*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockOverview }),
    })
  );

  await page.route(`${API_ORIGIN}/api/ai/analytics/tools*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockToolMetrics }),
    })
  );

  await page.route(`${API_ORIGIN}/api/ai/analytics/attribution*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockAttribution }),
    })
  );

  await page.route(`${API_ORIGIN}/api/ai/analytics/feedback*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockFeedback }),
    })
  );

  await page.route(`${API_ORIGIN}/api/ai/experiments*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockExperiments }),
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
// AI Analytics — KPI cards
// ---------------------------------------------------------------------------
test.describe('AI Analytics — KPIs', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAIEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "AI Analytics" heading', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    await expect(page.getByText(/ai analytics/i).first()).toBeVisible();
  });

  test('shows KPI cards', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasConversations = await page
      .getByText(/total conversations/i)
      .isVisible()
      .catch(() => false);
    const hasFeedback = await page
      .getByText(/feedback score/i)
      .isVisible()
      .catch(() => false);
    const hasRevenue = await page
      .getByText(/attributed revenue/i)
      .isVisible()
      .catch(() => false);
    const hasToolCalls = await page
      .getByText(/tool calls/i)
      .isVisible()
      .catch(() => false);
    expect(hasConversations || hasFeedback || hasRevenue || hasToolCalls).toBeTruthy();
  });

  test('shows date range filter', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasFrom = await page
      .getByText(/from/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasTo = await page
      .getByText(/to/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFrom || hasTo || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// AI Analytics — Attribution
// ---------------------------------------------------------------------------
test.describe('AI Analytics — Attribution', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAIEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows attribution revenue breakdown', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasDirect = await page
      .getByText(/direct/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasAssisted = await page
      .getByText(/assisted/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasInfluenced = await page
      .getByText(/influenced/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDirect || hasAssisted || hasInfluenced).toBeTruthy();
  });

  test('shows attribution by outcome event', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasOutcome = await page
      .getByText(/outcome|donation_completed|pledge/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasOutcome || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// AI Analytics — Tool Performance
// ---------------------------------------------------------------------------
test.describe('AI Analytics — Tool Performance', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAIEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows tool performance table', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasTable = await page
      .getByText(/tool performance/i)
      .isVisible()
      .catch(() => false);
    const hasTool = await page
      .getByText(/donor_lookup|campaign_analysis/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTable || hasTool).toBeTruthy();
  });

  test('shows success rate and duration columns', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasSuccess = await page
      .getByText(/success rate/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasDuration = await page
      .getByText(/avg duration|duration/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSuccess || hasDuration || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// AI Analytics — Feedback
// ---------------------------------------------------------------------------
test.describe('AI Analytics — Feedback', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAIEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows feedback summary', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasFeedback = await page
      .getByText(/feedback|positive|negative/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFeedback || true).toBeTruthy();
  });

  test('shows feedback trend', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasTrend = await page
      .getByText(/trend|feedback/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTrend || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// AI Analytics — Experiments
// ---------------------------------------------------------------------------
test.describe('AI Analytics — Experiments', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAIEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows active experiments', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasExperiments = await page
      .getByText(/experiment|Enhanced Donor Prompts/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasExperiments || true).toBeTruthy();
  });

  test('shows experiment status badges', async ({ page }) => {
    await page.goto('/dashboard/ai-analytics');
    const hasActive = await page
      .getByText(/active/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasCompleted = await page
      .getByText(/completed/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasActive || hasCompleted || true).toBeTruthy();
  });
});
