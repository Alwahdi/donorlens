import type { Page, BrowserContext } from '@playwright/test';

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';
const TEST_EMAIL = process.env.E2E_USER_EMAIL || 'test@donorlens.com';
const TEST_PASSWORD = process.env.E2E_USER_PASSWORD || 'TestPassword123!';

export { TEST_EMAIL, TEST_PASSWORD, API_URL };

/**
 * Login via the UI — fills the login form and waits for redirect to dashboard.
 */
export async function login(page: Page, email = TEST_EMAIL, password = TEST_PASSWORD) {
  await page.goto('/login', { timeout: 60_000 });
  await page.waitForLoadState('domcontentloaded');

  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[placeholder="Enter your password"]').fill(password);
  await page.getByRole('button', { name: /sign in/i }).click();

  await page.waitForURL((url) => !url.pathname.includes('/login'), {
    timeout: 60_000,
  });
}

/**
 * Login via the API — injects auth cookies directly into the browser context.
 * Faster than UI login; useful for fixture setup.
 */
export async function loginViaAPI(context: BrowserContext) {
  const response = await context.request.post(`${API_URL}/api/auth/login`, {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });

  if (!response.ok()) {
    throw new Error(`API login failed: ${response.status()} ${await response.text()}`);
  }

  const body = await response.json();
  const { accessToken, refreshToken, user } = body.data;

  const cookies: Parameters<BrowserContext['addCookies']>[0] = [
    {
      name: 'dl_access_token',
      value: accessToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
    {
      name: 'dl_refresh_token',
      value: refreshToken,
      domain: 'localhost',
      path: '/',
      httpOnly: true,
      secure: false,
      sameSite: 'Lax',
    },
  ];

  // Extract CSRF token from Set-Cookie headers
  const setCookieHeaders = response
    .headersArray()
    .filter((h) => h.name.toLowerCase() === 'set-cookie');
  for (const h of setCookieHeaders) {
    const match = h.value.match(/dl_csrf_token=([^;]+)/);
    if (match) {
      cookies.push({
        name: 'dl_csrf_token',
        value: match[1],
        domain: 'localhost',
        path: '/',
        httpOnly: false,
        secure: false,
        sameSite: 'Lax',
      });
      break;
    }
  }

  await context.addCookies(cookies);

  return { accessToken, refreshToken, user };
}

/**
 * Logout via the UI — finds the user menu and clicks sign out.
 */
export async function logout(page: Page) {
  // Try user menu trigger in the header area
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
      await page.waitForURL(/\/login/, { timeout: 15_000 });
    }
  }
}
