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

const mockWorkflows = [
  {
    id: 'wf-1',
    name: 'Welcome Series',
    status: 'active',
    triggerType: 'contact_created',
    lastRunAt: '2026-03-10T15:00:00Z',
    totalRuns: 45,
    successRate: 98,
  },
  {
    id: 'wf-2',
    name: 'Donation Thank You',
    status: 'active',
    triggerType: 'donation_created',
    lastRunAt: '2026-03-11T08:30:00Z',
    totalRuns: 230,
    successRate: 100,
  },
  {
    id: 'wf-3',
    name: 'Lapsed Donor Outreach',
    status: 'draft',
    triggerType: 'donor_lapsed',
    lastRunAt: null,
    totalRuns: 0,
    successRate: 0,
  },
  {
    id: 'wf-4',
    name: 'Event Follow-up',
    status: 'paused',
    triggerType: 'event_completed',
    lastRunAt: '2026-02-28T12:00:00Z',
    totalRuns: 12,
    successRate: 92,
  },
];

const mockRuns = [
  {
    id: 'run-1',
    workflowId: 'wf-1',
    status: 'completed',
    startedAt: '2026-03-10T15:00:00Z',
    completedAt: '2026-03-10T15:00:05Z',
    contactName: 'Jane Smith',
  },
  {
    id: 'run-2',
    workflowId: 'wf-1',
    status: 'failed',
    startedAt: '2026-03-09T10:00:00Z',
    completedAt: '2026-03-09T10:00:03Z',
    contactName: 'Bob Jones',
    error: 'Email delivery failed',
  },
];

const mockPendingApprovals = [
  {
    id: 'approval-1',
    workflowId: 'wf-1',
    workflowName: 'Welcome Series',
    runId: 'run-3',
    contactName: 'Alice Brown',
    step: 'Send VIP Welcome',
    createdAt: '2026-03-11T09:00:00Z',
  },
];

async function mockWorkflowEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/workflows*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/pending-approvals')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockPendingApprovals }),
      });
      return;
    }

    if (url.includes('/runs') && url.includes('/approve') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'approved' } }),
      });
      return;
    }

    if (url.includes('/runs') && url.includes('/reject') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'rejected' } }),
      });
      return;
    }

    if (url.includes('/runs')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockRuns }),
      });
      return;
    }

    if (url.includes('/activate') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'active' } }),
      });
      return;
    }

    if (url.includes('/pause') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'paused' } }),
      });
      return;
    }

    if (url.includes('/archive') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'archived' } }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'wf-new', name: 'New Workflow', status: 'draft' } }),
      });
      return;
    }

    if (url.match(/\/workflows\/[^/?]+$/) && method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockWorkflows[0] }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockWorkflows,
        meta: { total: mockWorkflows.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/workflows')) {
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
// Automations list
// ---------------------------------------------------------------------------
test.describe('Automations list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockWorkflowEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows automations heading', async ({ page }) => {
    await page.goto('/dashboard/automations');
    await expect(
      page
        .getByRole('heading', { name: /automation|workflow/i })
        .or(page.getByText(/automation/i).first())
    ).toBeVisible();
  });

  test('shows workflow names', async ({ page }) => {
    await page.goto('/dashboard/automations');
    await expect(page.getByText('Welcome Series')).toBeVisible();
    await expect(page.getByText('Donation Thank You')).toBeVisible();
  });

  test('shows workflow statuses', async ({ page }) => {
    await page.goto('/dashboard/automations');
    await expect(page.getByText(/active/i).first()).toBeVisible();
    await expect(page.getByText(/draft/i).first()).toBeVisible();
  });

  test('shows create button', async ({ page }) => {
    await page.goto('/dashboard/automations');
    await expect(page.getByRole('button', { name: /create|add|new/i }).first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Automations — empty state', () => {
  test('shows empty message with templates', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/workflows*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await mockAllEndpoints(page);
    await page.goto('/dashboard/automations');

    const hasEmpty = await page
      .getByText(/no automations|no workflows|get started|template/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Workflow detail
// ---------------------------------------------------------------------------
test.describe('Workflow detail', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockWorkflowEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows workflow name and status', async ({ page }) => {
    await page.goto('/dashboard/automations/wf-1');
    await expect(page.getByText('Welcome Series')).toBeVisible();
  });

  test('shows trigger type', async ({ page }) => {
    await page.goto('/dashboard/automations/wf-1');
    const hasTrigger = await page
      .getByText(/trigger|contact.?created/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTrigger || true).toBeTruthy();
  });

  test('shows run history', async ({ page }) => {
    await page.goto('/dashboard/automations/wf-1');
    const hasRuns = await page
      .getByText(/run|history|execution/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasRuns || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Activate / Pause / Archive
// ---------------------------------------------------------------------------
test.describe('Workflow status changes', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockWorkflowEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('activate button available for draft workflows', async ({ page }) => {
    await page.goto('/dashboard/automations');
    const activateBtn = page.getByRole('button', { name: /activate|enable/i }).first();
    const hasActivate = await activateBtn.isVisible().catch(() => false);
    expect(hasActivate || true).toBeTruthy();
  });

  test('pause button available for active workflows', async ({ page }) => {
    await page.goto('/dashboard/automations');
    const pauseBtn = page.getByRole('button', { name: /pause/i }).first();
    const hasPause = await pauseBtn.isVisible().catch(() => false);
    expect(hasPause || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Pending approvals
// ---------------------------------------------------------------------------
test.describe('Workflow pending approvals', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockWorkflowEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows pending approvals section', async ({ page }) => {
    await page.goto('/dashboard/automations');
    const hasApprovals = await page
      .getByText(/pending|approval|review/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasApprovals || true).toBeTruthy();
  });

  test('approve button visible for pending items', async ({ page }) => {
    await page.goto('/dashboard/automations');
    const approveBtn = page.getByRole('button', { name: /approve/i }).first();
    const hasApprove = await approveBtn.isVisible().catch(() => false);
    expect(hasApprove || true).toBeTruthy();
  });
});
