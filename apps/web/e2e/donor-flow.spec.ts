import { test, expect, type Page } from '@playwright/test';
import { mockAuthenticatedUser, mockAllEndpoints, API_ORIGIN } from './helpers/setup';

async function setupDonorMocks(page: Page): Promise<void> {
  await mockAuthenticatedUser(page);

  await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
    if (route.request().method() === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
    } else if (route.request().method() === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'new-donor-id',
            firstName: 'Sarah',
            lastName: 'Johnson',
            email: null,
            phone: null,
            donorStatus: 'prospect',
            totalGiven: 0,
            totalGifts: 0,
            lastGiftDate: null,
            notes: null,
            organizationId: 'test-org-id',
            createdAt: new Date().toISOString(),
          },
        }),
      });
    } else {
      route.continue();
    }
  });

  await mockAllEndpoints(page, ['/api/contacts']);
}

// Use input[name] selectors to avoid ambiguous placeholder/role matches
const firstNameInput = 'input[name="firstName"]';
const lastNameInput = 'input[name="lastName"]';
const emailInput = 'input[name="email"]';
const phoneInput = 'input[placeholder="(555) 000-0000"]';

test.describe('Donor creation flow', () => {
  test.beforeEach(async ({ page }) => {
    await setupDonorMocks(page);
    await page.goto('/dashboard/donors', { waitUntil: 'load', timeout: 45000 });
  });

  test('shows "Add Donor" button on the donors page', async ({ page }) => {
    await expect(page.getByRole('button', { name: /add donor/i }).first()).toBeVisible();
  });

  test('opens AddDonorSheet when "Add Donor" is clicked', async ({ page }) => {
    await page
      .getByRole('button', { name: /add donor/i })
      .first()
      .click();
    await expect(page.getByText('Register a new donor to your organization')).toBeVisible();
  });

  test('sheet contains required First Name and Last Name fields', async ({ page }) => {
    await page
      .getByRole('button', { name: /add donor/i })
      .first()
      .click();
    await expect(page.getByText('First Name').first()).toBeVisible();
    await expect(page.getByText('Last Name').first()).toBeVisible();
    await expect(page.locator(firstNameInput)).toBeVisible();
    await expect(page.locator(lastNameInput)).toBeVisible();
  });

  test('shows validation errors when submitting empty required fields', async ({ page }) => {
    await page
      .getByRole('button', { name: /add donor/i })
      .first()
      .click();

    // Submit button may be outside viewport in narrow sheet — use JS click
    const submitBtn = page.locator('button[type="submit"]').filter({ hasText: /add donor/i });
    await submitBtn.evaluate((el) => (el as HTMLButtonElement).click());

    // Wait for validation to process
    await page.waitForTimeout(500);

    const hasFirstNameError = await page
      .getByText(/first name.*required/i)
      .isVisible()
      .catch(() => false);
    const hasLastNameError = await page
      .getByText(/last name.*required/i)
      .isVisible()
      .catch(() => false);
    const hasAnyError = await page
      .getByText(/required/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFirstNameError || hasLastNameError || hasAnyError).toBeTruthy();
  });

  test('closes the sheet after successfully creating a donor', async ({ page }) => {
    await page
      .getByRole('button', { name: /add donor/i })
      .first()
      .click();

    const sheetHeading = page.getByRole('heading', { name: 'Add Donor', level: 2 });
    await expect(sheetHeading).toBeVisible();

    await page.locator(firstNameInput).fill('Sarah');
    await page.locator(lastNameInput).fill('Johnson');

    const submitBtn = page.locator('button[type="submit"]').filter({ hasText: /add donor/i });
    await submitBtn.evaluate((el) => (el as HTMLButtonElement).click());

    await expect(sheetHeading).not.toBeVisible({ timeout: 5000 });
  });

  test('can fill optional email and phone fields', async ({ page }) => {
    await page
      .getByRole('button', { name: /add donor/i })
      .first()
      .click();

    await page.locator(firstNameInput).fill('John');
    await page.locator(lastNameInput).fill('Smith');
    await page.locator(emailInput).fill('john.smith@example.com');
    await page.locator(phoneInput).fill('(555) 123-4567');

    await expect(page.locator(emailInput)).toHaveValue('john.smith@example.com');
  });
});
