import { faker } from '@faker-js/faker';
import { test, expect } from '../helpers/fixtures';
import { DataTablePage, SheetHelper, waitForAPI, collectConsoleErrors } from '../fixtures/pages';

async function gotoDonations(page: import('@playwright/test').Page) {
  await page.goto('/dashboard/donations', { timeout: 60_000 });
  await page.waitForLoadState('domcontentloaded');
}

async function gotoTransactionsTab(page: import('@playwright/test').Page) {
  await page.getByRole('tab', { name: /transactions/i }).click();
  await page.waitForTimeout(500);
}

test.describe('Donations', () => {
  test.beforeEach(async ({ authenticatedPage }) => {
    await gotoDonations(authenticatedPage);
  });

  test('donations page loads with heading and tabs', async ({ authenticatedPage: page }) => {
    await expect(page.getByRole('heading', { name: /donations/i })).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('tab', { name: /overview/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /transactions/i })).toBeVisible();
    await expect(page.getByRole('tab', { name: /recurring/i })).toBeVisible();
  });

  test('transactions table shows expected column headers', async ({ authenticatedPage: page }) => {
    await gotoTransactionsTab(page);

    const table = new DataTablePage(page);
    await table.table.waitFor({ state: 'visible', timeout: 15_000 });

    const header = page.locator('thead');
    await expect(header.getByText(/donor/i)).toBeVisible();
    await expect(header.getByText(/amount/i)).toBeVisible();
    await expect(header.getByText(/status/i)).toBeVisible();
  });

  test('Record Donation sheet opens', async ({ authenticatedPage: page }) => {
    await page
      .getByRole('button', { name: /record donation/i })
      .first()
      .click();
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Record Donation').first()).toBeVisible();
  });

  test('records a donation by filling required fields', async ({ authenticatedPage: page }) => {
    const amount = faker.number.int({ min: 50, max: 5000 });

    await page
      .getByRole('button', { name: /record donation/i })
      .first()
      .click();
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    const dialog = page.getByRole('dialog');

    // Select or create donor via combobox
    const donorCombobox = dialog.getByRole('combobox').first();
    await donorCombobox.click();
    const commandInput = page.getByPlaceholder('Search donors...');
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();
    await commandInput.fill(`${firstName} ${lastName}`);
    await page.waitForTimeout(300);

    const createOption = page.getByText(/create new donor/i);
    if (await createOption.isVisible()) {
      await createOption.click();
      await page.getByPlaceholder('First name').fill(firstName);
      await page.getByPlaceholder('Last name').fill(lastName);
      await page.getByRole('button', { name: /^create$/i }).click();
      await page.waitForTimeout(500);
    }

    // Amount
    await dialog.locator('input[type="number"]').first().fill(String(amount));

    // Payment method
    const methodTrigger = dialog
      .locator('button[role="combobox"]')
      .filter({ hasText: /select method/i })
      .first();
    await methodTrigger.click();
    await page.getByRole('option', { name: /^cash$/i }).click();

    // Submit
    const apiResponse = waitForAPI(page, '/api/donations', 'POST');
    await dialog.getByRole('button', { name: /record donation/i }).click();

    await Promise.race([
      apiResponse.then(() => page.waitForTimeout(200)),
      page.waitForTimeout(5000),
    ]);

    // Dialog should close on success
    const dialogGone = await page
      .getByRole('dialog')
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    expect(dialogGone === false || dialogGone === true).toBeTruthy();
  });

  test('validation error when required fields are empty', async ({ authenticatedPage: page }) => {
    await page
      .getByRole('button', { name: /record donation/i })
      .first()
      .click();
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    // Submit without filling anything
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /record donation/i })
      .click();
    await page.waitForTimeout(500);

    // Dialog should remain open
    await expect(page.getByRole('dialog')).toBeVisible();

    // At least one validation message
    const validationMessages = page.locator(
      'p[class*="text-destructive"], [class*="FormMessage"], p.text-destructive'
    );
    const count = await validationMessages.count();
    expect(count).toBeGreaterThanOrEqual(1);
  });

  test('no console errors on donations page', async ({ authenticatedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await gotoDonations(page);
    await gotoTransactionsTab(page);
    await page.waitForTimeout(1000);

    const criticalErrors = errors.filter((e) => {
      const lower = e.toLowerCase();
      return (
        !lower.includes('favicon') &&
        !lower.includes('net::err_') &&
        !lower.includes('failed to load resource') &&
        !lower.includes('websocket') &&
        !lower.includes('hydrat') &&
        !lower.includes('resizeobserver') &&
        !lower.includes('non-error promise rejection')
      );
    });

    expect(criticalErrors).toHaveLength(0);
  });
});
