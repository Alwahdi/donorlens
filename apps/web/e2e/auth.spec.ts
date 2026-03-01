import { test, expect } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

test.describe('Login page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
    await page.goto('/login');
  });

  test('shows email and password fields', async ({ page }) => {
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByPlaceholder('Enter your password')).toBeVisible();
  });

  test('shows validation errors on empty submit', async ({ page }) => {
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email address')).toBeVisible();
    await expect(page.getByText('Password is required')).toBeVisible();
  });

  test('shows validation error for invalid email format', async ({ page }) => {
    await page.getByLabel('Email').fill('not-an-email');
    await page.getByPlaceholder('Enter your password').fill('somepassword');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email address')).toBeVisible();
  });

  test('navigates to /forgot-password via "Forgot password?" link', async ({ page }) => {
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL('/forgot-password');
  });

  test('navigates to /register via "Sign up" link', async ({ page }) => {
    await page.getByRole('link', { name: 'Sign up' }).click();
    await expect(page).toHaveURL('/register');
  });

  test('submit button is disabled while login request is in-flight', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/login`, async (route) => {
      // Delay so we can assert button state mid-flight
      await new Promise((r) => setTimeout(r, 1500));
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Invalid credentials' }),
      });
    });

    await page.getByLabel('Email').fill('user@example.com');
    await page.getByPlaceholder('Enter your password').fill('SomePassword1');

    const submitButton = page.getByRole('button', { name: 'Sign in' });
    await submitButton.click();

    await expect(submitButton).toBeDisabled();
  });
});

test.describe('Register page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
    await page.goto('/register');
  });

  test('shows all 4 fields', async ({ page }) => {
    await expect(page.getByLabel('Name')).toBeVisible();
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByLabel('Password')).toBeVisible();
    await expect(page.getByLabel('Confirm Password')).toBeVisible();
  });

  test('shows password requirements checklist', async ({ page }) => {
    await expect(page.getByText('At least 8 characters')).toBeVisible();
    await expect(page.getByText('One uppercase letter')).toBeVisible();
    await expect(page.getByText('One lowercase letter')).toBeVisible();
    await expect(page.getByText('One number')).toBeVisible();
  });

  test("shows error when passwords don't match", async ({ page }) => {
    await page.getByLabel('Name').fill('Jane Doe');
    await page.getByLabel('Email').fill('jane@example.com');
    await page.getByLabel('Password').fill('StrongPass1');
    await page.getByLabel('Confirm Password').fill('DifferentPass1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText("Passwords don't match")).toBeVisible();
  });

  test('has a "Sign in" link back to /login', async ({ page }) => {
    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL('/login');
  });
});

test.describe('Forgot password page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
    await page.goto('/forgot-password');
  });

  test('shows email field and submit button', async ({ page }) => {
    await expect(page.getByLabel('Email')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send reset instructions' })).toBeVisible();
  });

  test('shows validation error for invalid email', async ({ page }) => {
    await page.getByLabel('Email').fill('bad-email');
    await page.getByRole('button', { name: 'Send reset instructions' }).click();
    await expect(page.getByText('Invalid email address')).toBeVisible();
  });

  test('shows "Check your email" confirmation on success', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/forgot-password`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { message: 'Reset email sent' } }),
      });
    });

    await page.getByLabel('Email').fill('user@example.com');
    await page.getByRole('button', { name: 'Send reset instructions' }).click();
    await expect(page.getByText('Check your email')).toBeVisible();
  });
});
