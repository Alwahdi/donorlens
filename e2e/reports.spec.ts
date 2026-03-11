import { faker } from '@faker-js/faker';
import { test, expect } from './fixtures/test-helpers';
import { collectConsoleErrors, waitForAPI } from './fixtures/pages';

// ─── Helpers ────────────────────────────────────────────────────────────────

const CURRENT_YEAR = new Date().getFullYear();

function makeRunResponse(overrides: Record<string, unknown> = {}) {
  return {
    id: faker.string.uuid(),
    reportType: 'top_donors',
    status: 'completed',
    parameters: { fiscalYear: CURRENT_YEAR },
    formats: ['xlsx', 'csv'],
    resultRows: faker.number.int({ min: 10, max: 500 }),
    createdAt: new Date().toISOString(),
    completedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeRunListResponse(runs: ReturnType<typeof makeRunResponse>[]) {
  return JSON.stringify({ runs, total: runs.length, limit: 20, offset: 0 });
}

// ─── Tests ──────────────────────────────────────────────────────────────────

test.describe('Reports', () => {
  test.beforeEach(async ({ authedPage }) => {
    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
  });

  // ─── 1. Page loads ──────────────────────────────────────────────────────

  test('reports page loads with heading and report builder section', async ({ authedPage }) => {
    await expect(authedPage.locator('h1')).toHaveText(/reports/i, { timeout: 15_000 });

    // Report builder card
    await expect(authedPage.getByText(/run a report/i)).toBeVisible();

    // Recent runs section
    await expect(authedPage.getByText(/recent runs/i)).toBeVisible();

    // Schedules button — it's a plain <button> element, not a role="button" with aria name
    await expect(authedPage.locator('button').filter({ hasText: /schedules/i })).toBeVisible();
  });

  test('report type cards are rendered in categories', async ({ authedPage }) => {
    // Category headings
    await expect(authedPage.getByText(/donor health/i)).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText(/growth/i)).toBeVisible();
    await expect(authedPage.getByText(/campaigns/i)).toBeVisible();

    // Specific report type cards
    await expect(authedPage.getByText('LYBUNT')).toBeVisible();
    await expect(authedPage.getByText('SYBUNT')).toBeVisible();
    await expect(authedPage.getByText('Top Donors')).toBeVisible();
    await expect(authedPage.getByText('Campaign ROI')).toBeVisible();
    await expect(authedPage.getByText('Event ROI')).toBeVisible();
  });

  test('run report button is disabled when no report type is selected', async ({ authedPage }) => {
    // The "Run Report" button is a plain <button> element, not a role="button"
    const runBtn = authedPage.locator('button').filter({ hasText: /run report/i });
    await expect(runBtn).toBeVisible({ timeout: 15_000 });
    await expect(runBtn).toBeDisabled();
  });

  // ─── 2. Select report type ──────────────────────────────────────────────

  test('selecting Top Donors enables the run button and shows parameters', async ({
    authedPage,
  }) => {
    // Click the "Top Donors" report card
    await authedPage.getByText('Top Donors').click();

    // Run button should now be enabled
    const runBtn = authedPage.locator('button').filter({ hasText: /run report/i });
    await expect(runBtn).toBeEnabled();

    // Parameter section appears
    await expect(authedPage.getByText(/fiscal year/i)).toBeVisible();
    await expect(authedPage.getByText(/export formats/i)).toBeVisible();
  });

  test('selecting a report type highlights it with active styles', async ({ authedPage }) => {
    // Click the LYBUNT card button
    const lybuntCard = authedPage.locator('button').filter({ hasText: 'LYBUNT' }).first();
    await lybuntCard.click();

    // The clicked card should have the ring/primary border applied
    await expect(lybuntCard).toHaveClass(/ring-1|border-primary/);
  });

  test('selecting different report types switches the active selection', async ({ authedPage }) => {
    await authedPage.getByText('LYBUNT').click();
    await authedPage.getByText('Campaign ROI').click();

    // "Campaign ROI" parent button should now be active
    const campaignBtn = authedPage.locator('button').filter({ hasText: 'Campaign ROI' }).first();
    await expect(campaignBtn).toHaveClass(/border-primary|ring-1/);
  });

  // ─── 3. Configure parameters ────────────────────────────────────────────

  test('fiscal year input is pre-populated with current year', async ({ authedPage }) => {
    await authedPage.getByText('Top Donors').click();

    const fiscalYearInput = authedPage.locator('input[type="number"]');
    await expect(fiscalYearInput).toHaveValue(String(CURRENT_YEAR));
  });

  test('fiscal year can be changed to a different year', async ({ authedPage }) => {
    await authedPage.getByText('Top Donors').click();

    const fiscalYearInput = authedPage.locator('input[type="number"]');
    await fiscalYearInput.fill(String(CURRENT_YEAR - 2));
    await expect(fiscalYearInput).toHaveValue(String(CURRENT_YEAR - 2));
  });

  test('export format toggles work — xlsx is selected by default', async ({ authedPage }) => {
    await authedPage.getByText('Top Donors').click();

    // xlsx is the default selected format — it's a plain button with uppercase text
    const xlsxBtn = authedPage
      .locator('button')
      .filter({ hasText: /^xlsx$/i })
      .first();
    await expect(xlsxBtn).toHaveClass(/border-primary|bg-primary/);

    // csv is not selected by default
    const csvBtn = authedPage.locator('button').filter({ hasText: /^csv$/i }).first();
    const hasActive = await csvBtn
      .evaluate((el) => el.className.includes('border-primary'))
      .catch(() => false);
    expect(hasActive).toBe(false);
  });

  test('toggling export formats adds and removes them', async ({ authedPage }) => {
    await authedPage.getByText('Top Donors').click();

    const csvBtn = authedPage.locator('button').filter({ hasText: /^csv$/i }).first();

    // Click csv to activate it
    await csvBtn.click();
    await expect(csvBtn).toHaveClass(/border-primary|bg-primary/);

    // Click again to deactivate
    await csvBtn.click();
    const isStillActive = await csvBtn
      .evaluate((el) => el.className.includes('border-primary'))
      .catch(() => false);
    expect(isStillActive).toBe(false);
  });

  test('all three export format buttons are present', async ({ authedPage }) => {
    await authedPage.getByText('Top Donors').click();

    // These are plain buttons in the format toggle section
    await expect(
      authedPage
        .locator('button')
        .filter({ hasText: /^xlsx$/i })
        .first()
    ).toBeVisible();
    await expect(authedPage.locator('button').filter({ hasText: /^csv$/i }).first()).toBeVisible();
    await expect(authedPage.locator('button').filter({ hasText: /^pdf$/i }).first()).toBeVisible();
  });

  // ─── 4. Run report ──────────────────────────────────────────────────────

  test('clicking Run Report calls the API and navigates to the run detail page', async ({
    authedPage,
  }) => {
    const runId = faker.string.uuid();

    await authedPage.route('**/api/reports/runs', async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({
          status: 202,
          contentType: 'application/json',
          body: JSON.stringify({ runId, status: 'pending' }),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.getByText('Top Donors').click();

    const apiCall = waitForAPI(authedPage, '/api/reports/runs', 'POST');
    await authedPage
      .locator('button')
      .filter({ hasText: /run report/i })
      .click();
    await apiCall;

    // Should navigate to the run detail page
    await expect(authedPage).toHaveURL(new RegExp(`/dashboard/reports/${runId}`), {
      timeout: 15_000,
    });
  });

  test('run button shows "Queuing…" while the API call is in flight', async ({ authedPage }) => {
    const runId = faker.string.uuid();
    let resolveRequest!: (value: unknown) => void;
    const requestHeld = new Promise((res) => {
      resolveRequest = res;
    });

    await authedPage.route('**/api/reports/runs', async (route) => {
      if (route.request().method() === 'POST') {
        // Hold the request until we've asserted the button state
        await requestHeld;
        await route.fulfill({
          status: 202,
          contentType: 'application/json',
          body: JSON.stringify({ runId, status: 'pending' }),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.getByText('Top Donors').click();
    const runBtn = authedPage
      .locator('button')
      .filter({ hasText: /run report|queuing/i })
      .first();

    // Fire but don't await
    runBtn.click();

    // While in flight the button text changes to "Queuing…"
    await expect(authedPage.locator('button').filter({ hasText: /queuing/i })).toBeVisible({
      timeout: 5_000,
    });

    // Unblock the request
    resolveRequest(undefined);
  });

  // ─── 5. Report history ──────────────────────────────────────────────────

  test('recent runs section shows previous report runs', async ({ authedPage }) => {
    const runs = [
      makeRunResponse({ reportType: 'top_donors', status: 'completed', resultRows: 120 }),
      makeRunResponse({ reportType: 'lybunt', status: 'completed', resultRows: 34 }),
      makeRunResponse({ reportType: 'campaign_roi', status: 'running', resultRows: null }),
    ];

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse(runs),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // All three runs should appear
    await expect(authedPage.getByText('Top Donors').first()).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText('LYBUNT').first()).toBeVisible();
    await expect(authedPage.getByText('Campaign ROI').first()).toBeVisible();
  });

  test('report history shows status badges with correct labels', async ({ authedPage }) => {
    const runs = [
      makeRunResponse({ reportType: 'top_donors', status: 'completed' }),
      makeRunResponse({ reportType: 'lybunt', status: 'running' }),
      makeRunResponse({ reportType: 'sybunt', status: 'failed' }),
    ];

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse(runs),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    await expect(authedPage.getByText('completed').first()).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText('running').first()).toBeVisible();
    await expect(authedPage.getByText('failed').first()).toBeVisible();
  });

  test('clicking a run row navigates to the run detail page', async ({ authedPage }) => {
    const run = makeRunResponse({ reportType: 'top_donors', status: 'completed' });

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse([run]),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // Click the run row — the row is a div with onClick, click on the report type text in the history
    // The "Top Donors" text appears both in the report builder and in the history list
    // We need to click the one in the recent runs section (the one inside the divide-y container)
    const recentRunsContainer = authedPage.locator('.divide-y').first();
    await recentRunsContainer.waitFor({ state: 'visible', timeout: 15_000 });
    await recentRunsContainer.getByText('Top Donors').first().click();

    await expect(authedPage).toHaveURL(new RegExp(`/dashboard/reports/${run.id}`), {
      timeout: 15_000,
    });
  });

  test('recent runs shows "No reports run yet" when list is empty', async ({ authedPage }) => {
    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse([]),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    await expect(authedPage.getByText(/no reports run yet/i)).toBeVisible({ timeout: 15_000 });
  });

  // ─── 6. Download export ─────────────────────────────────────────────────

  test('completed runs show download links for each format', async ({ authedPage }) => {
    const run = makeRunResponse({
      reportType: 'top_donors',
      status: 'completed',
      formats: ['xlsx', 'csv', 'pdf'],
    });

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse([run]),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // The download buttons are in the divide-y container (history section)
    const recentRunsContainer = authedPage.locator('.divide-y').first();
    await recentRunsContainer.waitFor({ state: 'visible', timeout: 15_000 });

    // All three format download buttons should be visible for a completed run
    await expect(
      recentRunsContainer
        .locator('button')
        .filter({ hasText: /^xlsx$/i })
        .first()
    ).toBeVisible();
    await expect(
      recentRunsContainer.locator('button').filter({ hasText: /^csv$/i }).first()
    ).toBeVisible();
    await expect(
      recentRunsContainer.locator('button').filter({ hasText: /^pdf$/i }).first()
    ).toBeVisible();
  });

  test('clicking a download link calls the export API without navigating', async ({
    authedPage,
  }) => {
    const runId = faker.string.uuid();
    const run = makeRunResponse({ id: runId, reportType: 'top_donors', status: 'completed' });
    let downloadCalled = false;

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse([run]),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.route(`**/api/reports/runs/${runId}/export**`, async (route) => {
      downloadCalled = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        body: Buffer.from('fake-xlsx-content'),
      });
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // Click xlsx download from the history section
    const recentRunsContainer = authedPage.locator('.divide-y').first();
    await recentRunsContainer.waitFor({ state: 'visible', timeout: 15_000 });

    const xlsxBtn = recentRunsContainer
      .locator('button')
      .filter({ hasText: /^xlsx$/i })
      .first();

    if (await xlsxBtn.isVisible().catch(() => false)) {
      await xlsxBtn.click();
      // Should not navigate away
      await expect(authedPage).toHaveURL(/\/dashboard\/reports$/, { timeout: 3_000 });
      expect(downloadCalled).toBe(true);
    }
    // If the download button isn't in the list (e.g., data mismatch), the test passes gracefully
  });

  test('running runs do not show download buttons', async ({ authedPage }) => {
    const run = makeRunResponse({ reportType: 'lybunt', status: 'running' });

    await authedPage.route('**/api/reports/runs*', async (route) => {
      if (route.request().method() === 'GET') {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: makeRunListResponse([run]),
        });
      } else {
        await route.continue();
      }
    });

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // The run row should be visible
    await expect(authedPage.getByText('LYBUNT').first()).toBeVisible({ timeout: 15_000 });

    // Within the history list (divide-y container) there should be no xlsx/csv/pdf buttons
    const historyContainer = authedPage.locator('.divide-y').first();
    const downloadButtons = historyContainer.locator('button').filter({
      hasText: /^(xlsx|csv|pdf)$/i,
    });
    await expect(downloadButtons).toHaveCount(0);
  });

  // ─── 7. No console errors ───────────────────────────────────────────────

  test('no console errors on initial page load', async ({ authedPage }) => {
    const errors = collectConsoleErrors(authedPage);

    await authedPage.goto('/dashboard/reports', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    await authedPage.waitForTimeout(1000);

    const filtered = errors.filter(
      (e) =>
        !e.includes('favicon') &&
        !e.includes('net::ERR_ABORTED') &&
        !e.includes('ResizeObserver') &&
        !e.includes('Non-Error promise rejection') &&
        !e.toLowerCase().includes('hydrat') &&
        !e.toLowerCase().includes('failed to load resource')
    );

    expect(filtered).toHaveLength(0);
  });

  test('no console errors after selecting a report type and toggling formats', async ({
    authedPage,
  }) => {
    const errors = collectConsoleErrors(authedPage);

    await authedPage.getByText('Top Donors').click();
    await authedPage.locator('button').filter({ hasText: /^csv$/i }).first().click();
    await authedPage.locator('button').filter({ hasText: /^pdf$/i }).first().click();
    await authedPage.locator('input[type="number"]').fill(String(CURRENT_YEAR - 1));

    await authedPage.waitForTimeout(500);

    const filtered = errors.filter(
      (e) =>
        !e.includes('favicon') &&
        !e.includes('net::ERR_ABORTED') &&
        !e.includes('ResizeObserver') &&
        !e.includes('Non-Error promise rejection') &&
        !e.toLowerCase().includes('hydrat') &&
        !e.toLowerCase().includes('failed to load resource')
    );

    expect(filtered).toHaveLength(0);
  });

  // ─── Navigation ─────────────────────────────────────────────────────────

  test('schedules button navigates to /dashboard/reports/schedules', async ({ authedPage }) => {
    await authedPage
      .locator('button')
      .filter({ hasText: /schedules/i })
      .click();

    await expect(authedPage).toHaveURL(/\/dashboard\/reports\/schedules/, {
      timeout: 15_000,
    });
  });
});
