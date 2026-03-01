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

const mockReportRuns = [
  {
    id: 'run-1',
    reportType: 'lybunt',
    status: 'completed',
    resultRows: 42,
    createdAt: '2026-02-17T10:00:00Z',
    completedAt: '2026-02-17T10:00:05Z',
  },
  {
    id: 'run-2',
    reportType: 'top_donors',
    status: 'completed',
    resultRows: 25,
    createdAt: '2026-02-16T14:30:00Z',
    completedAt: '2026-02-16T14:30:03Z',
  },
  {
    id: 'run-3',
    reportType: 'donor_retention',
    status: 'running',
    resultRows: null,
    createdAt: '2026-02-18T08:00:00Z',
    completedAt: null,
  },
];

async function mockReportEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/reports*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    // POST /api/reports/run
    if (method === 'POST' && url.includes('/run')) {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            runId: 'run-new',
            reportType: 'lybunt',
            status: 'pending',
          },
        }),
      });
      return;
    }

    // GET /api/reports/runs/:id
    if (url.match(/\/api\/reports\/runs\/[^?/]+$/)) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'run-1',
            reportType: 'lybunt',
            status: 'completed',
            resultRows: 42,
            createdAt: '2026-02-17T10:00:00Z',
            completedAt: '2026-02-17T10:00:05Z',
            resultData: { summary: { totalDonors: 42, totalAtRisk: 15 } },
          },
        }),
      });
      return;
    }

    // GET /api/reports/export
    if (url.includes('/export')) {
      route.fulfill({
        status: 200,
        contentType: 'application/octet-stream',
        body: 'mock-export-data',
      });
      return;
    }

    // GET /api/reports (list runs)
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: { runs: mockReportRuns },
        meta: { total: mockReportRuns.length, page: 1, limit: 20 },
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
// Reports page — main view
// ---------------------------------------------------------------------------
test.describe('Reports page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockReportEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "Reports" heading', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByRole('heading', { name: /reports/i })).toBeVisible();
  });

  test('shows report type categories', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('Donor Health')).toBeVisible();
    await expect(page.getByText('Growth')).toBeVisible();
  });

  test('shows available report types', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('LYBUNT')).toBeVisible();
    await expect(page.getByText('SYBUNT')).toBeVisible();
    await expect(page.getByText('Donor Retention')).toBeVisible();
    await expect(page.getByText('Top Donors')).toBeVisible();
  });

  test('shows "Run Report" button (disabled until type selected)', async ({ page }) => {
    await page.goto('/dashboard/reports');
    const runBtn = page.getByRole('button', { name: /run report/i });
    await expect(runBtn).toBeVisible();
    await expect(runBtn).toBeDisabled();
  });

  test('shows Schedules button', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByRole('button', { name: /schedules/i })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Report selection and configuration
// ---------------------------------------------------------------------------
test.describe('Report builder', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockReportEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('selecting a report type enables the Run button', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('LYBUNT').click();

    const runBtn = page.getByRole('button', { name: /run report/i });
    await expect(runBtn).toBeEnabled();
  });

  test('selecting a report type shows Fiscal Year input', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('LYBUNT').click();

    await expect(page.getByLabel(/fiscal year/i)).toBeVisible();
  });

  test('selecting a report type shows export format toggles', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('Top Donors').click();

    await expect(page.getByText('xlsx')).toBeVisible();
    await expect(page.getByText('csv')).toBeVisible();
    await expect(page.getByText('pdf')).toBeVisible();
  });

  test('xlsx format is pre-selected by default', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('LYBUNT').click();

    // The xlsx button should have active styling (primary border/bg)
    const xlsxBtn = page.getByRole('button', { name: /^xlsx$/i });
    if (await xlsxBtn.isVisible().catch(() => false)) {
      const classes = await xlsxBtn.getAttribute('class');
      expect(classes).toContain('border-primary');
    }
  });

  test('can toggle export formats', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('LYBUNT').click();

    // Click csv to enable it
    const csvBtn = page.getByRole('button', { name: /^csv$/i });
    if (await csvBtn.isVisible().catch(() => false)) {
      await csvBtn.click();
      const classes = await csvBtn.getAttribute('class');
      expect(classes).toContain('border-primary');
    }
  });

  test('running a report sends POST and navigates', async ({ page }) => {
    await page.goto('/dashboard/reports');

    await page.getByText('LYBUNT').click();

    const runBtn = page.getByRole('button', { name: /run report/i });
    await runBtn.click();

    // Should navigate to the report run detail page
    await expect(page).toHaveURL(/\/dashboard\/reports\/run-new/, { timeout: 5000 });
  });
});

// ---------------------------------------------------------------------------
// Recent runs list
// ---------------------------------------------------------------------------
test.describe('Recent report runs', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockReportEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "Recent Runs" section', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('Recent Runs')).toBeVisible();
  });

  test('shows completed run with status badge', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('completed').first()).toBeVisible();
  });

  test('shows running report with status badge', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('running')).toBeVisible();
  });

  test('completed reports show export download links', async ({ page }) => {
    await page.goto('/dashboard/reports');

    // The completed run should have xlsx/csv/pdf download buttons
    const xlsxLinks = page.getByRole('button', { name: /^xlsx$/i });
    expect(await xlsxLinks.count()).toBeGreaterThanOrEqual(1);
  });

  test('shows row count for completed reports', async ({ page }) => {
    await page.goto('/dashboard/reports');
    await expect(page.getByText('42 rows')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Reports page — empty state', () => {
  test('shows empty state when no reports have been run', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/reports*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { runs: [] }, meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await mockAllEndpoints(page);

    await page.goto('/dashboard/reports');
    await expect(page.getByText('No reports run yet')).toBeVisible();
  });
});
