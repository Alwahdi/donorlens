import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

async function setupMocks(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/auth/me`, (route) => {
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
    });
  });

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
}

test.describe('Donor creation flow', () => {
  test.beforeEach(async ({ page }) => {
    await setupMocks(page);
    await page.goto('/dashboard/donors');
  });

  test('shows "Add Donor" button on the donors page', async ({ page }) => {
    await expect(page.getByRole('button', { name: /add donor/i })).toBeVisible();
  });

  test('opens AddDonorSheet when "Add Donor" is clicked', async ({ page }) => {
    await page.getByRole('button', { name: /add donor/i }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByText('Register a new donor to your organization')).toBeVisible();
  });

  test('sheet contains required First Name and Last Name fields', async ({ page }) => {
    await page.getByRole('button', { name: /add donor/i }).click();
    await expect(page.getByLabel(/first name/i)).toBeVisible();
    await expect(page.getByLabel(/last name/i)).toBeVisible();
  });

  test('shows validation errors when submitting empty required fields', async ({ page }) => {
    await page.getByRole('button', { name: /add donor/i }).click();

    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: /add donor/i }).click();

    await expect(page.getByText('First name is required')).toBeVisible();
    await expect(page.getByText('Last name is required')).toBeVisible();
  });

  test('closes the sheet after successfully creating a donor', async ({ page }) => {
    await page.getByRole('button', { name: /add donor/i }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await page.getByLabel(/first name/i).fill('Sarah');
    await page.getByLabel(/last name/i).fill('Johnson');

    await dialog.getByRole('button', { name: /add donor/i }).click();

    await expect(dialog).not.toBeVisible({ timeout: 5000 });
  });

  test('can fill optional email and phone fields', async ({ page }) => {
    await page.getByRole('button', { name: /add donor/i }).click();

    await page.getByLabel(/first name/i).fill('John');
    await page.getByLabel(/last name/i).fill('Smith');
    await page.getByLabel(/email/i).fill('john.smith@example.com');
    await page.getByLabel(/phone/i).fill('(555) 123-4567');

    // Fields should hold the values
    await expect(page.getByLabel(/email/i)).toHaveValue('john.smith@example.com');
    await expect(page.getByLabel(/phone/i)).toHaveValue('(555) 123-4567');
  });
});
