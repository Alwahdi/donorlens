/**
 * Auth Flow E2E Tests
 *
 * Complete end-to-end authentication flow with Playwright
 */

import { test, expect } from '@playwright/test';

test.describe('Authentication Flow', () => {
  test('should complete full registration and login flow', async ({ page }) => {
    // 1. Navigate to register page
    await page.goto('/register');

    // 2. Fill in registration form
    const email = `test-${Date.now()}@example.com`;
    await page.fill('[name="email"]', email);
    await page.fill('[name="password"]', 'TestPassword123');
    await page.fill('[name="confirmPassword"]', 'TestPassword123');
    await page.fill('[name="name"]', 'Test User');

    // 3. Submit registration
    await page.click('button[type="submit"]');

    // 4. Check for success (either redirect to dashboard or email verification)
    await expect(page).toHaveURL(/\/(dashboard|verify-email)/);

    // 5. If email verification is required, we'd handle that here
    // (skipped in test environment)

    // 6. Logout
    if (await page.url().includes('/dashboard')) {
      await page.click('button:has-text("Logout")');
      await expect(page).toHaveURL('/login');
    }

    // 7. Login with same credentials
    await page.goto('/login');
    await page.fill('[name="email"]', email);
    await page.fill('[name="password"]', 'TestPassword123');
    await page.click('button[type="submit"]');

    // 8. Should be redirected to dashboard
    await expect(page).toHaveURL('/dashboard');
  });

  test('should show error for invalid login credentials', async ({ page }) => {
    await page.goto('/login');

    await page.fill('[name="email"]', 'nonexistent@example.com');
    await page.fill('[name="password"]', 'wrongpassword');
    await page.click('button[type="submit"]');

    // Should show error message
    await expect(page.locator('[role="alert"]')).toBeVisible();
    await expect(page.locator('[role="alert"]')).toContainText(/invalid|failed/i);
  });

  test('should toggle password visibility', async ({ page }) => {
    await page.goto('/login');

    const passwordInput = page.locator('[name="password"]');
    const toggleButton = page
      .locator('button:has-text("Show")')
      .or(page.locator('button svg[class*="eye"]').locator('..'));

    // Password should be hidden by default
    await expect(passwordInput).toHaveAttribute('type', 'password');

    // Click toggle to show password
    await toggleButton.first().click();
    await expect(passwordInput).toHaveAttribute('type', 'text');

    // Click toggle to hide password again
    await toggleButton.first().click();
    await expect(passwordInput).toHaveAttribute('type', 'password');
  });

  test('should navigate to forgot password page', async ({ page }) => {
    await page.goto('/login');

    await page.click('a:has-text("Forgot password")');
    await expect(page).toHaveURL('/forgot-password');

    // Should have email input
    await expect(page.locator('[name="email"]')).toBeVisible();
  });

  test('should submit forgot password request', async ({ page }) => {
    await page.goto('/forgot-password');

    await page.fill('[name="email"]', 'test@example.com');
    await page.click('button[type="submit"]');

    // Should show success message (even if email doesn't exist, for security)
    await expect(page.locator('text=/check your email|email sent/i')).toBeVisible();
  });

  test('should navigate between auth pages', async ({ page }) => {
    // Start at login
    await page.goto('/login');

    // Navigate to register
    await page.click('a:has-text("Sign up")');
    await expect(page).toHaveURL('/register');

    // Navigate back to login
    await page.click('a:has-text("Sign in")');
    await expect(page).toHaveURL('/login');
  });

  test('should validate registration form', async ({ page }) => {
    await page.goto('/register');

    // Try to submit empty form
    await page.click('button[type="submit"]');

    // Should show validation errors
    await expect(page.locator('text=/invalid email|email is required/i')).toBeVisible();
    await expect(page.locator('text=/password.*required|password.*8/i')).toBeVisible();
  });

  test('should validate password requirements', async ({ page }) => {
    await page.goto('/register');

    // Fill with weak password
    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'weak');
    await page.click('button[type="submit"]');

    // Should show password requirements error
    await expect(page.locator('text=/password.*8.*characters/i')).toBeVisible();
  });

  test('should validate password match', async ({ page }) => {
    await page.goto('/register');

    await page.fill('[name="email"]', 'test@example.com');
    await page.fill('[name="password"]', 'TestPassword123');
    await page.fill('[name="confirmPassword"]', 'DifferentPassword123');
    await page.click('button[type="submit"]');

    // Should show password mismatch error
    await expect(page.locator('text=/passwords.*match/i')).toBeVisible();
  });
});

test.describe('Protected Routes', () => {
  test('should redirect to login when accessing protected route', async ({ page }) => {
    // Try to access dashboard without being logged in
    await page.goto('/dashboard');

    // Should redirect to login
    await expect(page).toHaveURL('/login');
  });
});
