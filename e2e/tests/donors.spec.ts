import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { test, expect } from '../helpers/fixtures';
import {
  DataTablePage,
  SheetHelper,
  FormHelper,
  waitForToast,
  waitForAPI,
  collectConsoleErrors,
} from '../fixtures/pages';

function makeDonor() {
  return {
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    email: faker.internet.email({ provider: 'e2e-test.donorlens.dev' }),
    phone: faker.phone.number({ style: 'national' }),
    notes: faker.lorem.sentence(),
  };
}

async function createDonorViaAPI(
  apiContext: import('@playwright/test').APIRequestContext,
  data: ReturnType<typeof makeDonor>
) {
  const res = await apiContext.post('/api/contacts', {
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      donorStatus: 'prospect',
      notes: data.notes,
    },
    headers: { 'Idempotency-Key': randomUUID() },
  });

  if (!res.ok()) {
    throw new Error(`Failed to create donor via API: ${res.status()} ${await res.text()}`);
  }

  const body = await res.json();
  return body.data as {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
}

async function deleteDonorViaAPI(
  apiContext: import('@playwright/test').APIRequestContext,
  id: string
) {
  await apiContext.delete(`/api/contacts/${id}`);
}

test.describe('Donors page', () => {
  test('donors page loads with heading', async ({ authenticatedPage: page }) => {
    const consoleErrors = collectConsoleErrors(page);

    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: 'Donors' })).toBeVisible({ timeout: 15_000 });

    expect(
      consoleErrors.filter((e) => !e.includes('Warning:') && !e.includes('hydrat'))
    ).toHaveLength(0);
  });

  test('Add Donor sheet opens with required fields', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Donors' })
      .waitFor({ state: 'visible', timeout: 15_000 });

    await page.getByRole('button', { name: /add donor/i }).click();
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    await expect(sheet.sheet.getByLabel(/first name/i)).toBeVisible({
      timeout: 5_000,
    });
    await expect(sheet.sheet.getByLabel(/last name/i)).toBeVisible();
    await expect(sheet.sheet.getByLabel(/email/i)).toBeVisible();

    await page.keyboard.press('Escape');
    await sheet.waitForClosed();
  });

  test('creates a new donor through Add Donor sheet', async ({ authenticatedPage: page }) => {
    const donor = makeDonor();

    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Donors' })
      .waitFor({ state: 'visible', timeout: 15_000 });

    await page.getByRole('button', { name: /add donor/i }).click();
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    const form = new FormHelper(page, sheet.sheet);
    await form.fill('First Name', donor.firstName);
    await form.fill('Last Name', donor.lastName);
    await form.fill('Email', donor.email);
    await form.fill('Phone', donor.phone);
    await sheet.selectOption('Status', 'Active');

    const apiPromise = waitForAPI(page, '/api/contacts', 'POST');
    await form.submit('Add Donor');
    await apiPromise;

    await waitForToast(page, `${donor.firstName} ${donor.lastName} added`);
    await sheet.waitForClosed();
  });

  test('clicking a donor row opens the detail view', async ({
    authenticatedPage: page,
    apiContext,
  }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Donors' })
      .waitFor({ state: 'visible', timeout: 15_000 });

    // Search to find the donor
    await page
      .getByPlaceholder(/search/i)
      .first()
      .fill(donor.lastName);
    await page.waitForTimeout(600);

    const table = new DataTablePage(page);
    await table.rows.first().click();
    await page.waitForTimeout(500);

    await expect(page.getByText(donor.firstName, { exact: false })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByText(donor.lastName, { exact: false })).toBeVisible({ timeout: 10_000 });

    await deleteDonorViaAPI(apiContext, created.id);
  });

  test('donor detail page shows tabs', async ({ authenticatedPage: page, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await page.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    await expect(page.getByRole('tab', { name: /donations/i })).toBeVisible({
      timeout: 15_000,
    });

    await page.getByRole('tab', { name: /activity/i }).click();
    await expect(page.getByRole('tab', { name: /activity/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await page.getByRole('tab', { name: /tasks/i }).click();
    await expect(page.getByRole('tab', { name: /tasks/i })).toHaveAttribute(
      'aria-selected',
      'true'
    );

    await deleteDonorViaAPI(apiContext, created.id);
  });

  test('search donors filters the table', async ({ authenticatedPage: page, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page
      .getByRole('heading', { name: 'Donors' })
      .waitFor({ state: 'visible', timeout: 15_000 });

    await page
      .getByPlaceholder(/search/i)
      .first()
      .fill(donor.lastName);
    await page.waitForTimeout(600);

    const table = new DataTablePage(page);
    const count = await table.rows.count();
    expect(count).toBeGreaterThanOrEqual(1);

    await expect(page.getByText(donor.lastName, { exact: false })).toBeVisible({ timeout: 10_000 });

    await deleteDonorViaAPI(apiContext, created.id);
  });
});
