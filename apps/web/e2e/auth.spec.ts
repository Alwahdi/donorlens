import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

// Increase timeout for auth pages — dev server can be slow to compile
test.setTimeout(60_000);

async function mockUnauthenticated(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 401,
      contentType: 'application/json',
      body: JSON.stringify({ message: 'Unauthorized' }),
    })
  );
  await page.route(`${API_ORIGIN}/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/')) {
      route.fallback();
      return;
    }
    if (url.includes('/socket.io')) {
      route.abort();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [] }),
    });
  });
}

async function gotoAuth(page: Page, path: string): Promise<void> {
  await page.goto(path, { waitUntil: 'load', timeout: 45000 });
  await page.locator('button[type="submit"]').waitFor({ state: 'visible', timeout: 10000 });
}

test.describe('Login page', () => {
  test.beforeEach(async ({ page }) => {
    await mockUnauthenticated(page);
    await gotoAuth(page, '/login');
  });

  test('shows email and password fields', async ({ page }) => {
    await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
    await expect(page.getByPlaceholder('Enter your password')).toBeVisible();
  });

  test('shows validation errors on empty submit', async ({ page }) => {
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email address').first()).toBeVisible();
    await expect(page.getByText('Password is required')).toBeVisible();
  });

  test('shows validation error for invalid email format', async ({ page }) => {
    await page.getByPlaceholder('you@example.com').fill('bad@nodot');
    await page.getByPlaceholder('Enter your password').fill('somepassword');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByText('Invalid email address')).toBeVisible();
  });

  test('navigates to /forgot-password via "Forgot password?" link', async ({ page }) => {
    await page.getByRole('link', { name: 'Forgot password?' }).click();
    await expect(page).toHaveURL(/forgot-password/);
  });

  test('navigates to /register via "Sign up" link', async ({ page }) => {
    await page.getByRole('link', { name: 'Sign up' }).click();
    await expect(page).toHaveURL(/register/);
  });

  test('submit button is disabled while login request is in-flight', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/login`, async (route) => {
      await new Promise((r) => setTimeout(r, 2000));
      await route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Invalid credentials' }),
      });
    });

    await page.getByPlaceholder('you@example.com').fill('user@example.com');
    await page.getByPlaceholder('Enter your password').fill('SomePassword1');

    const submitButton = page.getByRole('button', { name: 'Sign in' });
    await submitButton.click();

    await expect(submitButton).toBeDisabled();
  });
});

test.describe('Register page', () => {
  test.beforeEach(async ({ page }) => {
    await mockUnauthenticated(page);
    await gotoAuth(page, '/register');
  });

  test('shows all 4 fields', async ({ page }) => {
    await expect(page.getByPlaceholder('John Doe')).toBeVisible();
    await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
    await expect(page.getByPlaceholder('Create a strong password')).toBeVisible();
    await expect(page.getByPlaceholder('Confirm your password')).toBeVisible();
  });

  test('shows password requirements checklist', async ({ page }) => {
    await expect(page.getByText('At least 8 characters')).toBeVisible();
    await expect(page.getByText('One uppercase letter')).toBeVisible();
    await expect(page.getByText('One lowercase letter')).toBeVisible();
    await expect(page.getByText('One number')).toBeVisible();
  });

  test("shows error when passwords don't match", async ({ page }) => {
    await page.getByPlaceholder('John Doe').fill('Jane Doe');
    await page.getByPlaceholder('you@example.com').fill('jane@example.com');
    await page.getByPlaceholder('Create a strong password').fill('StrongPass1');
    await page.getByPlaceholder('Confirm your password').fill('DifferentPass1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText("Passwords don't match")).toBeVisible();
  });

  test('has a "Sign in" link back to /login', async ({ page }) => {
    await page.getByRole('link', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/login/);
  });
});

test.describe('Forgot password page', () => {
  test.beforeEach(async ({ page }) => {
    await mockUnauthenticated(page);
    await gotoAuth(page, '/forgot-password');
  });

  test('shows email field and submit button', async ({ page }) => {
    await expect(page.getByPlaceholder('you@example.com')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Send reset instructions' })).toBeVisible();
  });

  test('shows validation error for invalid email', async ({ page }) => {
    await page.getByPlaceholder('you@example.com').fill('bad@nodot');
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

    await page.getByPlaceholder('you@example.com').fill('user@example.com');
    await page.getByRole('button', { name: 'Send reset instructions' }).click();
    await expect(page.getByText('Check your email')).toBeVisible();
  });
});
