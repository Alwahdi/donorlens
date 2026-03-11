import { test, expect } from './fixtures/test-helpers';
import { collectConsoleErrors } from './fixtures/pages';

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Assert a page loaded without a 5xx error and without critical JS errors. */
async function assertPageLoads(
  page: Parameters<typeof collectConsoleErrors>[0],
  url: string,
  opts?: { skipStatus?: boolean }
) {
  const errors = collectConsoleErrors(page);
  const response = await page.goto(url, { timeout: 60_000, waitUntil: 'domcontentloaded' });

  if (!opts?.skipStatus) {
    expect(response?.status(), `HTTP status for ${url}`).toBeLessThan(500);
  }

  await page.waitForLoadState('domcontentloaded');

  // Filter out noise: React hydration warnings, third-party scripts, etc.
  const critical = errors.filter(
    (e) =>
      !e.includes('ERR_ABORTED') &&
      !e.includes('favicon') &&
      !e.includes('net::') &&
      !e.includes('Cross-Origin') &&
      !e.toLowerCase().includes('hydrat') &&
      !e.includes('Warning:')
  );

  expect(critical, `Critical JS errors on ${url}`).toHaveLength(0);
}

// ---------------------------------------------------------------------------
// Public / unauthenticated pages
// ---------------------------------------------------------------------------

test.describe('Public page smoke tests', () => {
  test('homepage loads without server error', async ({ page }) => {
    await assertPageLoads(page, '/');
    await expect(page.locator('body')).not.toBeEmpty();
  });

  test('login page — form visible', async ({ page }) => {
    await assertPageLoads(page, '/login');
    await expect(page.getByText('Email').first()).toBeVisible();
    await expect(page.getByText('Password').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
  });

  test('register page — form visible', async ({ page }) => {
    await assertPageLoads(page, '/register');
    await expect(page.getByText('Email').first()).toBeVisible();
    await expect(page.getByRole('button', { name: /create account/i })).toBeVisible();
  });

  test('features page — marketing content visible', async ({ page }) => {
    await assertPageLoads(page, '/features');
    // The Features page has an <h1> with "Built for the entire"
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    // At least one feature section heading renders
    await expect(page.getByRole('heading', { level: 2 }).first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Authenticated dashboard pages
// ---------------------------------------------------------------------------

test.describe('Dashboard smoke tests', () => {
  test('dashboard home — widget area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard');
    await page.waitForLoadState('domcontentloaded');
    // The dashboard shell always has a main content container; wait for it
    await expect(page.locator('main, [role="main"], .flex-1').first()).toBeVisible();
  });

  test('donors page — table / empty state renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/donors');
    await page.waitForLoadState('domcontentloaded');
    // Either a data-table or an empty state component is present
    const table = page.locator('table, [data-testid="data-table"]').first();
    const emptyState = page.locator('[data-testid="empty-state"], [aria-label*="No donors"]');
    await expect(table.or(emptyState).first()).toBeVisible({ timeout: 15_000 });
  });

  test('campaigns page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/campaigns');
    await page.waitForLoadState('domcontentloaded');
    const content = page
      .locator('table, [data-testid="data-table"], [data-testid="empty-state"], h1, h2')
      .first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('events page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/events');
    await page.waitForLoadState('domcontentloaded');
    const content = page
      .locator('table, [data-testid="data-table"], [data-testid="empty-state"], h1, h2')
      .first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('donations page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/donations');
    await page.waitForLoadState('domcontentloaded');
    // Donations page has heading "Donations" and stat cards
    await expect(page.getByRole('heading', { name: /donations/i }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('communications page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/communications');
    await page.waitForLoadState('domcontentloaded');
    const content = page
      .locator('table, [data-testid="data-table"], [data-testid="empty-state"], h1, h2, button')
      .first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('segments page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/segments');
    await page.waitForLoadState('domcontentloaded');
    const content = page.locator('[data-testid="empty-state"], h1, h2, button').first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('pledges page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/pledges');
    await page.waitForLoadState('domcontentloaded');
    const content = page
      .locator('table, [data-testid="data-table"], [data-testid="empty-state"], h1, h2')
      .first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('tax receipts page — content area renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/tax-receipts');
    await page.waitForLoadState('domcontentloaded');
    const content = page.locator('[role="tablist"], h1, h2, button').first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('settings branding page — form renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/settings/branding');
    await page.waitForLoadState('domcontentloaded');
    // Branding page has inputs for org name / colors
    const formElement = page.locator('input, textarea, [role="form"], form').first();
    await expect(formElement).toBeVisible({ timeout: 15_000 });
  });

  test('settings payment-methods page — content renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/settings/payment-methods');
    await page.waitForLoadState('domcontentloaded');
    const content = page.locator('h1, h2, input, [role="switch"]').first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });

  test('reports page — content renders', async ({ authedPage: page }) => {
    await assertPageLoads(page, '/dashboard/reports');
    await page.waitForLoadState('domcontentloaded');
    const content = page.locator('h1, h2, button').first();
    await expect(content).toBeVisible({ timeout: 15_000 });
  });
});

// ---------------------------------------------------------------------------
// API health endpoint
// ---------------------------------------------------------------------------

test.describe('API health', () => {
  test('GET /health/live returns 200', async ({ request }) => {
    const response = await request.get(`${API_URL}/health/live`);
    expect(response.status()).toBe(200);
  });

  test('GET /health/ready returns 200 or 503 (not 5xx crash)', async ({ request }) => {
    const response = await request.get(`${API_URL}/health/ready`);
    // 200 = healthy, 503 = degraded but still responding — both acceptable in smoke tests
    expect(response.status()).toBeLessThan(500);
  });
});
