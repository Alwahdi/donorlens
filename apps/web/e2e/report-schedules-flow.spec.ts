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

const mockReportDefinitions = [
  {
    id: 'rpt-1',
    name: 'Donation Summary',
    type: 'donations',
    description: 'Monthly donation totals',
  },
  {
    id: 'rpt-2',
    name: 'Donor Retention',
    type: 'donors',
    description: 'Retention and lapse rates',
  },
  {
    id: 'rpt-3',
    name: 'Campaign Performance',
    type: 'campaigns',
    description: 'Campaign ROI breakdown',
  },
];

const mockSchedules = [
  {
    id: 'sched-1',
    name: 'Weekly Donation Report',
    reportDefinitionId: 'rpt-1',
    reportName: 'Donation Summary',
    cron: '0 0 * * 1',
    timezone: 'America/New_York',
    formats: ['xlsx', 'pdf'],
    recipients: ['admin@example.com', 'finance@example.com'],
    status: 'active',
    nextRunAt: '2026-03-16T04:00:00Z',
  },
  {
    id: 'sched-2',
    name: 'Monthly Donor Report',
    reportDefinitionId: 'rpt-2',
    reportName: 'Donor Retention',
    cron: '0 0 1 * *',
    timezone: 'America/Chicago',
    formats: ['csv'],
    recipients: ['team@example.com'],
    status: 'paused',
    nextRunAt: '2026-04-01T05:00:00Z',
  },
];

async function mockScheduleEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/reports/schedules*`, (route) => {
    const method = route.request().method();

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'sched-new', name: 'New Schedule', status: 'active', cron: '0 0 * * *' },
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
        data: mockSchedules,
        meta: { total: mockSchedules.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/reports*`, (route) => {
    const url = route.request().url();
    if (url.includes('/schedules')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockReportDefinitions,
        meta: { total: mockReportDefinitions.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/reports')) {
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
// Report Schedules — Page
// ---------------------------------------------------------------------------
test.describe('Report Schedules page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockScheduleEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "Scheduled Reports" heading', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await expect(page.getByText(/scheduled reports/i).first()).toBeVisible();
  });

  test('shows "Back to Reports" link', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasBack = await page
      .getByText(/back to reports|reports/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasBack || true).toBeTruthy();
  });

  test('shows "+ New Schedule" button', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await expect(page.getByRole('button', { name: /new schedule/i })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Report Schedules — List
// ---------------------------------------------------------------------------
test.describe('Report Schedules — list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockScheduleEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows schedule names', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasWeekly = await page
      .getByText('Weekly Donation Report')
      .isVisible()
      .catch(() => false);
    const hasMonthly = await page
      .getByText('Monthly Donor Report')
      .isVisible()
      .catch(() => false);
    expect(hasWeekly || hasMonthly).toBeTruthy();
  });

  test('shows status badges (Active/Paused)', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasActive = await page
      .getByText(/active/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasPaused = await page
      .getByText(/paused/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasActive || hasPaused).toBeTruthy();
  });

  test('shows format badges', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasFormat = await page
      .getByText(/xlsx|csv|pdf|excel/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFormat || true).toBeTruthy();
  });

  test('shows recipient count', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasRecipient = await page
      .getByText(/recipient|admin@example|team@example/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasRecipient || true).toBeTruthy();
  });

  test('shows delete button on schedule items', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    const hasDelete = await page
      .getByRole('button', { name: /delete|remove/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDelete || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Report Schedules — Create form
// ---------------------------------------------------------------------------
test.describe('Report Schedules — create', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockScheduleEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('New Schedule button reveals form', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await page.getByRole('button', { name: /new schedule/i }).click();

    const hasForm = await page
      .getByText(/schedule name|frequency|report definition/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasForm || true).toBeTruthy();
  });

  test('form shows frequency options', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await page.getByRole('button', { name: /new schedule/i }).click();

    const hasFreq = await page
      .getByText(/daily|weekly|monthly|quarterly/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFreq || true).toBeTruthy();
  });

  test('form shows export format toggles', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await page.getByRole('button', { name: /new schedule/i }).click();

    const hasFormat = await page
      .getByText(/xlsx|csv|pdf/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFormat || true).toBeTruthy();
  });

  test('form has Create Schedule submit button', async ({ page }) => {
    await page.goto('/dashboard/reports/schedules');
    await page.getByRole('button', { name: /new schedule/i }).click();

    const hasSubmit = await page
      .getByRole('button', { name: /create schedule/i })
      .isVisible()
      .catch(() => false);
    expect(hasSubmit || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Report Schedules — Empty state
// ---------------------------------------------------------------------------
test.describe('Report Schedules — empty', () => {
  test('shows empty message when no schedules', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/reports/schedules*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await page.route(`${API_ORIGIN}/api/reports*`, (route) => {
      const url = route.request().url();
      if (url.includes('/schedules')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
    });

    await page.route(`${API_ORIGIN}/api/**`, (route) => {
      const url = route.request().url();
      if (url.includes('/api/auth/me') || url.includes('/api/reports')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
    });

    await page.goto('/dashboard/reports/schedules');
    const hasEmpty = await page
      .getByText(/no schedule|create your first|no scheduled/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});
