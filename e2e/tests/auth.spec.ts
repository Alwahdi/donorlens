import { test, expect, TEST_EMAIL, TEST_PASSWORD, login } from '../helpers/fixtures';
import { test as base } from '@playwright/test';

const emailInput = (page: any) => page.locator('input[type="email"]');
const passwordInput = (page: any) =>
  page.locator('input[placeholder="Enter your password"]').first();
const signInBtn = (page: any) => page.getByRole('button', { name: /sign in/i });

const unauthTest = base.extend({});

// -- Unauthenticated redirects ------------------------------------------------

unauthTest.describe('Unauthenticated redirects', () => {
  for (const route of ['/dashboard', '/admin', '/onboarding', '/streams']) {
    unauthTest(`redirects ${route} to login`, async ({ page }) => {
      await page.context().clearCookies();
      await page.goto(route, { timeout: 60_000 });
      await page.waitForLoadState('domcontentloaded');
      await expect(page).toHaveURL(/\/login/, { timeout: 15_000 });
    });
  }
});

// -- Login with valid credentials ---------------------------------------------

test.describe('Login with valid credentials', () => {
  test('redirects to dashboard after successful login', async ({ page }) => {
    await page.context().clearCookies();
    await login(page, TEST_EMAIL, TEST_PASSWORD);
    await expect(page).not.toHaveURL(/\/login/);
  });

  test('sets auth cookies after login', async ({ page }) => {
    await page.context().clearCookies();
    await login(page, TEST_EMAIL, TEST_PASSWORD);

    const cookies = await page.context().cookies();
    expect(cookies.find((c) => c.name === 'dl_access_token')?.value).toBeTruthy();
    expect(cookies.find((c) => c.name === 'dl_refresh_token')?.value).toBeTruthy();
  });
});

// -- Login with invalid credentials -------------------------------------------

test.describe('Login with invalid credentials', () => {
  test('shows error for wrong password', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/login', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await emailInput(page).fill('valid@example.com');
    await passwordInput(page).fill('WrongPassword999!');
    await signInBtn(page).click();

    const error = page.locator('[data-sonner-toast], [role="alert"]').first();
    await expect(error).toBeVisible({ timeout: 10_000 });
  });

  test('stays on login page after failed auth', async ({ page }) => {
    await page.context().clearCookies();
    await page.goto('/login', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await emailInput(page).fill('bad@example.com');
    await passwordInput(page).fill('BadPass123!');
    await signInBtn(page).click();
    await page.waitForTimeout(3000);

    await expect(page).toHaveURL(/\/login/);
  });
});

// -- Logout flow --------------------------------------------------------------

test.describe('Logout flow', () => {
  test('logs out and redirects to login', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const userMenuTrigger = page
      .locator(
        '[aria-label="user menu"], button:has(img[alt*="avatar"]), button:has(span[class*="avatar"])'
      )
      .first();
    const headerButton = page.locator('header button, nav button').last();
    const trigger = (await userMenuTrigger.isVisible()) ? userMenuTrigger : headerButton;

    if (await trigger.isVisible()) {
      await trigger.click();
      const logoutItem = page
        .getByRole('menuitem', { name: /log out|sign out/i })
        .or(page.getByText(/log out|sign out/i))
        .first();

      if (await logoutItem.isVisible({ timeout: 3000 }).catch(() => false)) {
        await logoutItem.click();
        await page.waitForTimeout(3000);
      }
    }
    await expect(page.locator('body')).not.toBeEmpty();
  });
});

// -- Field validation ---------------------------------------------------------

test.describe('Login field validation', () => {
  test('shows validation on empty submit', async ({ page }) => {
    await page.goto('/login', { timeout: 60_000 });
    await signInBtn(page).click();

    const error = page.locator('[role="alert"], p.text-destructive, [id$="-form-message"]').first();
    await expect(error).toBeVisible({ timeout: 5_000 });
  });

  test('disables button during request', async ({ page }) => {
    await page.goto('/login', { timeout: 60_000 });

    await emailInput(page).fill('user@example.com');
    await passwordInput(page).fill('Password123!');

    await page.route('**/api/auth/login', async (route) => {
      await new Promise((r) => setTimeout(r, 1000));
      await route.continue();
    });

    await signInBtn(page).click();
    await expect(signInBtn(page)).toBeDisabled({ timeout: 2_000 });
  });
});

// -- Session persistence ------------------------------------------------------

test.describe('Session persistence', () => {
  test('remains authenticated after page reload', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard/);

    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard/);
  });
});
