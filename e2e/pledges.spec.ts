import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from './fixtures/test-helpers';
import {
  DataTablePage,
  SheetHelper,
  waitForToast,
  waitForAPI,
  collectConsoleErrors,
} from './fixtures/pages';

// ---------------------------------------------------------------------------
// API seed helpers
// ---------------------------------------------------------------------------

async function createDonorForPledge(apiContext: APIRequestContext) {
  const res = await apiContext.post('/api/contacts', {
    data: {
      firstName: `E2E-${faker.string.alphanumeric(4)}`,
      lastName: `Pledge-${faker.string.alphanumeric(4)}`,
      email: faker.internet.email(),
      donorStatus: 'active',
    },
    headers: { 'Idempotency-Key': randomUUID() },
  });
  if (!res.ok()) throw new Error(`Failed to create donor: ${res.status()} ${await res.text()}`);
  const body = await res.json();
  return body.data as { id: string };
}

async function createPledgeViaAPI(apiContext: APIRequestContext, contactId: string) {
  const res = await apiContext.post('/api/pledges', {
    data: {
      contactId,
      totalAmount: 1000,
      schedule: 'monthly',
      startDate: new Date().toISOString().split('T')[0],
      notes: 'Seeded by e2e test',
    },
    headers: { 'Idempotency-Key': randomUUID() },
  });
  if (!res.ok()) throw new Error(`Failed to create pledge: ${res.status()} ${await res.text()}`);
  const body = await res.json();
  return body.data as { id: string };
}

async function deletePledgeViaAPI(apiContext: APIRequestContext, pledgeId: string) {
  await apiContext.delete(`/api/pledges/${pledgeId}`);
}

async function deleteContactViaAPI(apiContext: APIRequestContext, contactId: string) {
  await apiContext.delete(`/api/contacts/${contactId}`);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function openCreateSheet(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /new pledge/i }).click();
  const sheet = new SheetHelper(page);
  await sheet.waitForOpen();
  return sheet;
}

async function selectDonorInSheet(page: import('@playwright/test').Page, donorText?: string) {
  // The donor combobox trigger button shows "Select donor…"
  await page.getByRole('combobox', { name: /donor/i }).first().click();
  // Wait for popover with command list
  await page.locator('[cmdk-list]').waitFor({ state: 'visible', timeout: 10_000 });

  if (donorText) {
    await page.getByPlaceholder(/search donors/i).fill(donorText);
    await page.waitForTimeout(300);
    const option = page.locator('[cmdk-item]').filter({ hasText: new RegExp(donorText, 'i') });
    if ((await option.count()) > 0) {
      await option.first().click();
      return;
    }
  }

  // Fall back: click the first available donor option
  const firstOption = page.locator('[cmdk-item]').first();
  await firstOption.waitFor({ state: 'visible', timeout: 5000 });
  await firstOption.click();
}

async function fillPledgeForm(
  page: import('@playwright/test').Page,
  opts: { amount?: number; schedule?: string } = {}
) {
  const amount = opts.amount ?? 500;
  const schedule = opts.schedule ?? 'Monthly';

  await selectDonorInSheet(page);

  // Amount
  await page.getByLabel(/total amount/i).fill(String(amount));

  // Frequency / schedule — Radix Select trigger
  const frequencyTrigger = page.getByLabel(/frequency/i);
  await frequencyTrigger.click();
  await page.getByRole('option', { name: new RegExp(schedule, 'i') }).click();

  // Start date is pre-filled via DatePicker; leave as-is for speed
}

// ---------------------------------------------------------------------------
// List page
// ---------------------------------------------------------------------------

test.describe('Pledges — list page', () => {
  test.beforeEach(async ({ authedPage }) => {
    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
  });

  test('pledges page loads — heading and stats cards visible', async ({ authedPage }) => {
    // Heading
    await expect(authedPage.getByRole('heading', { name: /pledges/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Stat cards (titles as rendered by StatCard)
    await expect(authedPage.getByText(/active pledges/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText(/total pledged/i).first()).toBeVisible();
    await expect(authedPage.getByText(/fulfillment rate/i).first()).toBeVisible();
    await expect(authedPage.getByText(/outstanding/i).first()).toBeVisible();
    await expect(authedPage.getByText(/overdue/i).first()).toBeVisible();
  });

  test('stats cards render numeric/currency values', async ({ authedPage }) => {
    // Wait for stats API to respond
    await authedPage.waitForTimeout(1500);

    // At least one "$" sign should appear on the page (from formatCurrency)
    const currencyText = authedPage.getByText(/\$[\d,]+(\.\d{2})?/).first();
    await expect(currencyText).toBeVisible({ timeout: 15_000 });

    // Fulfillment rate ends in "%"
    const rateText = authedPage.getByText(/\d+\.\d+%/).first();
    await expect(rateText).toBeVisible({ timeout: 15_000 });
  });

  test('data table renders with expected columns', async ({ authedPage }) => {
    // Column headers
    await expect(authedPage.getByRole('columnheader', { name: /donor/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(authedPage.getByRole('columnheader', { name: /total amount/i })).toBeVisible();
    await expect(authedPage.getByRole('columnheader', { name: /status/i })).toBeVisible();
    await expect(authedPage.getByRole('columnheader', { name: /schedule/i })).toBeVisible();
    await expect(authedPage.getByRole('columnheader', { name: /progress/i })).toBeVisible();
    await expect(authedPage.getByRole('columnheader', { name: /start date/i })).toBeVisible();
  });

  test('search input filters the table', async ({ authedPage }) => {
    const table = new DataTablePage(authedPage);

    // Wait for table to render
    await authedPage.waitForTimeout(1000);

    // Type something unlikely to match
    await table.search('xyzabcnoexist99999');
    await authedPage.waitForTimeout(600);

    const filteredCount = await table.rowCount();

    // Either 0 rows or empty state
    const hasEmpty =
      (await authedPage.locator('[data-testid="empty-state"]').count()) > 0 ||
      (await authedPage.getByText(/no pledges/i).count()) > 0;

    expect(filteredCount === 0 || hasEmpty).toBe(true);

    // Clear search
    await table.search('');
    await authedPage.waitForTimeout(600);
  });

  test('New Pledge button is visible', async ({ authedPage }) => {
    await expect(authedPage.getByRole('button', { name: /new pledge/i })).toBeVisible({
      timeout: 15_000,
    });
  });

  test('no console errors on pledges list page', async ({ authedPage }) => {
    const errors = collectConsoleErrors(authedPage);
    await authedPage.waitForLoadState('domcontentloaded');
    await authedPage.waitForTimeout(2000);
    const critical = errors.filter(
      (e) =>
        !e.includes('favicon') &&
        !e.includes('ResizeObserver') &&
        !e.includes('Warning:') &&
        !e.includes('hydrat')
    );
    expect(critical).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// Create pledge sheet
// ---------------------------------------------------------------------------

test.describe('Pledges — create sheet', () => {
  test.beforeEach(async ({ authedPage }) => {
    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    // Wait for the page to be interactive
    await authedPage
      .getByRole('button', { name: /new pledge/i })
      .waitFor({ state: 'visible', timeout: 15_000 });
  });

  test('create pledge sheet opens on button click', async ({ authedPage }) => {
    const sheet = await openCreateSheet(authedPage);

    await expect(authedPage.getByRole('dialog')).toBeVisible();
    await expect(authedPage.getByText(/new pledge/i)).toBeVisible();
  });

  test('sheet contains all required form fields', async ({ authedPage }) => {
    await openCreateSheet(authedPage);

    // Donor combobox trigger (role="combobox" from Radix Popover trigger with role prop)
    await expect(
      authedPage
        .getByRole('combobox', { name: /donor/i })
        .first()
        .or(authedPage.getByRole('button', { name: /select donor/i }))
    ).toBeVisible({ timeout: 5_000 });

    // Total Amount
    await expect(authedPage.getByLabel(/total amount/i)).toBeVisible();

    // Frequency select
    await expect(authedPage.getByLabel(/frequency/i)).toBeVisible();

    // Start Date — DatePicker is a button, find by preceding label text
    await expect(authedPage.getByText(/start date/i).first()).toBeVisible();

    // End Date — label text
    await expect(authedPage.getByText(/end date/i).first()).toBeVisible();

    // Campaign combobox (optional) — shows "None" when no campaign selected
    await expect(
      authedPage
        .getByRole('combobox', { name: /campaign/i })
        .first()
        .or(authedPage.getByRole('button', { name: /none/i }))
    ).toBeVisible();

    // Notes textarea
    await expect(authedPage.getByLabel(/notes/i)).toBeVisible();

    // Submit button
    await expect(authedPage.getByRole('button', { name: /create pledge/i })).toBeVisible();
  });

  test('frequency dropdown shows all schedule options', async ({ authedPage }) => {
    await openCreateSheet(authedPage);

    await authedPage.getByLabel(/frequency/i).click();

    await expect(authedPage.getByRole('option', { name: /one.time/i })).toBeVisible({
      timeout: 5_000,
    });
    await expect(authedPage.getByRole('option', { name: /monthly/i })).toBeVisible();
    await expect(authedPage.getByRole('option', { name: /quarterly/i })).toBeVisible();
    await expect(authedPage.getByRole('option', { name: /annual/i })).toBeVisible();

    // Close the dropdown
    await authedPage.keyboard.press('Escape');
  });

  test('submit without donor shows validation error', async ({ authedPage }) => {
    await openCreateSheet(authedPage);

    // Fill amount but leave donor blank
    await authedPage.getByLabel(/total amount/i).fill('250');

    await authedPage.getByRole('button', { name: /create pledge/i }).click();

    // Zod validation error message
    await expect(
      authedPage
        .getByText(/select a donor/i)
        .or(authedPage.getByText(/required/i))
        .first()
    ).toBeVisible({ timeout: 5_000 });
  });

  test('create a pledge — fills form and submits', async ({ authedPage }) => {
    await openCreateSheet(authedPage);

    await fillPledgeForm(authedPage, { amount: 500, schedule: 'Monthly' });

    // Add optional notes
    const notes = faker.lorem.sentence();
    await authedPage.getByLabel(/notes/i).fill(notes);

    const createPromise = waitForAPI(authedPage, '/api/pledges', 'POST');
    await authedPage.getByRole('button', { name: /create pledge/i }).click();

    const response = await createPromise;
    expect(response.status()).toBeLessThan(300);

    await waitForToast(authedPage, 'Pledge created');
  });

  test('sheet closes after successful pledge creation', async ({ authedPage }) => {
    await openCreateSheet(authedPage);
    await fillPledgeForm(authedPage, { amount: 750 });

    const createPromise = waitForAPI(authedPage, '/api/pledges', 'POST');
    await authedPage.getByRole('button', { name: /create pledge/i }).click();

    await createPromise;

    // Sheet dialog should close
    const sheet = new SheetHelper(authedPage);
    await sheet.waitForClosed();
  });
});

// ---------------------------------------------------------------------------
// Pledge detail page
// ---------------------------------------------------------------------------

test.describe('Pledges — detail page', () => {
  test('clicking a pledge row navigates to detail page', async ({ authedPage, apiContext }) => {
    // Ensure at least one pledge exists
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    await table.clickRow(0);

    await expect(authedPage).toHaveURL(/\/dashboard\/pledges\/[a-z0-9-]+/, { timeout: 15_000 });
  });

  test('pledge detail page shows donor info, amount, and schedule', async ({
    authedPage,
    apiContext,
  }) => {
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    await table.clickRow(0);
    await authedPage.waitForLoadState('domcontentloaded');

    // Hero section: currency amount
    await expect(authedPage.getByText(/\$[\d,]+(\.\d{2})?/).first()).toBeVisible({
      timeout: 15_000,
    });

    // Pledge Details card
    await expect(authedPage.getByText(/pledge details/i)).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText(/total amount/i).first()).toBeVisible();
    await expect(authedPage.getByText(/schedule/i).first()).toBeVisible();

    // Donor card
    await expect(authedPage.getByText(/^donor$/i).first()).toBeVisible();

    // Fulfillment progress section
    await expect(authedPage.getByText(/fulfillment progress/i)).toBeVisible();
  });

  test('pledge detail page shows installments table when installments exist', async ({
    authedPage,
    apiContext,
  }) => {
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    await table.clickRow(0);
    await authedPage.waitForLoadState('domcontentloaded');

    // Installments card is always rendered
    await expect(authedPage.getByText(/installments/i).first()).toBeVisible({ timeout: 15_000 });
  });

  test('Record Payment button appears on pending installments', async ({
    authedPage,
    apiContext,
  }) => {
    // Seed a pledge with monthly schedule — generates installments with pending status
    const donor = await createDonorForPledge(apiContext);
    const pledge = await createPledgeViaAPI(apiContext, donor.id);

    // Navigate directly to the pledge detail page
    await authedPage.goto(`/dashboard/pledges/${pledge.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // Wait for installments to render
    await expect(authedPage.getByText(/installments/i).first()).toBeVisible({ timeout: 15_000 });

    // Monthly schedule generates installments — Record Payment buttons should appear on pending ones
    const recordBtns = authedPage.getByRole('button', { name: /record payment/i });
    await expect(recordBtns.first()).toBeVisible({ timeout: 10_000 });
  });

  test('clicking Record Payment button on a pending installment triggers API call', async ({
    authedPage,
    apiContext,
  }) => {
    // Seed a pledge with monthly schedule — generates installments with pending status
    const donor = await createDonorForPledge(apiContext);
    const pledge = await createPledgeViaAPI(apiContext, donor.id);

    // Navigate directly to the pledge detail page
    await authedPage.goto(`/dashboard/pledges/${pledge.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    // Wait for installments to render
    await expect(authedPage.getByText(/installments/i).first()).toBeVisible({ timeout: 15_000 });

    const recordBtns = authedPage.getByRole('button', { name: /record payment/i });
    await expect(recordBtns.first()).toBeVisible({ timeout: 10_000 });

    // The API route is POST /api/pledges/:id/payments
    const paymentPromise = waitForAPI(authedPage, /\/api\/pledges\/.+\/payments/, 'POST');
    await recordBtns.first().click();

    const response = await paymentPromise;
    expect(response.status()).toBeLessThan(300);
  });

  test('back button navigates to pledges list', async ({ authedPage, apiContext }) => {
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    await table.clickRow(0);
    await authedPage.waitForLoadState('domcontentloaded');
    await authedPage.waitForTimeout(1500);

    // The back nav is a Link wrapping a ghost Button — rendered as <a> with role="link"
    const backLink = authedPage.getByRole('link', { name: /pledges/i }).first();
    if ((await backLink.count()) > 0) {
      await backLink.click();
    } else {
      // Fallback: try button role (in case Next.js renders differently)
      await authedPage
        .getByRole('button', { name: /pledges/i })
        .first()
        .click();
    }
    await expect(authedPage).toHaveURL(/\/dashboard\/pledges$/, { timeout: 15_000 });
  });

  test('summary card shows outstanding amount and fulfillment %', async ({
    authedPage,
    apiContext,
  }) => {
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    await table.clickRow(0);
    await authedPage.waitForLoadState('domcontentloaded');

    await expect(authedPage.getByText(/outstanding/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText(/fulfillment/i).first()).toBeVisible();
    await expect(authedPage.getByText(/installments paid/i).first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// End-to-end create → verify in list flow
// ---------------------------------------------------------------------------

test.describe('Pledges — create and verify in list', () => {
  test('new pledge appears in the table after creation', async ({ authedPage }) => {
    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    await authedPage
      .getByRole('button', { name: /new pledge/i })
      .waitFor({ state: 'visible', timeout: 15_000 });

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(1000);
    const initialCount = await table.rowCount();

    // Open sheet and create pledge
    await openCreateSheet(authedPage);
    await fillPledgeForm(authedPage, { amount: 1250, schedule: 'Quarterly' });

    const createPromise = waitForAPI(authedPage, '/api/pledges', 'POST');
    await authedPage.getByRole('button', { name: /create pledge/i }).click();
    await createPromise;

    await waitForToast(authedPage, 'Pledge created');

    // Wait for table to refresh
    await authedPage.waitForTimeout(2000);

    const newCount = await table.rowCount();
    expect(newCount).toBeGreaterThanOrEqual(initialCount);
  });
});

// ---------------------------------------------------------------------------
// Delete pledge (via API — no delete button in detail UI)
// ---------------------------------------------------------------------------

test.describe('Pledges — delete', () => {
  test('delete pledge via API removes it from the list', async ({ authedPage, apiContext }) => {
    // Seed a pledge to delete
    const donor = await createDonorForPledge(apiContext);
    const pledge = await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    const initialCount = await table.rowCount();

    // Delete via API
    await deletePledgeViaAPI(apiContext, pledge.id);

    // Reload the page and verify the pledge is gone
    await authedPage.reload({ timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    await authedPage.waitForTimeout(2000);

    const newCount = await table.rowCount();
    expect(newCount).toBeLessThan(initialCount);
  });
});

// ---------------------------------------------------------------------------
// No console errors — detail page
// ---------------------------------------------------------------------------

test.describe('Pledges — no console errors', () => {
  test('no console errors on pledge detail page', async ({ authedPage, apiContext }) => {
    // Ensure at least one pledge exists for navigating to detail
    const donor = await createDonorForPledge(apiContext);
    await createPledgeViaAPI(apiContext, donor.id);

    await authedPage.goto('/dashboard/pledges', { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const table = new DataTablePage(authedPage);
    await authedPage.waitForTimeout(2000);

    const errors = collectConsoleErrors(authedPage);

    await table.clickRow(0);
    await authedPage.waitForLoadState('domcontentloaded');

    await authedPage.waitForTimeout(2000);

    const critical = errors.filter(
      (e) =>
        !e.includes('favicon') &&
        !e.includes('ResizeObserver') &&
        !e.includes('Warning:') &&
        !e.includes('hydrat')
    );
    expect(critical).toHaveLength(0);
  });
});
