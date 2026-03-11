import {
  test as base,
  type Page,
  type BrowserContext,
  type APIRequestContext,
  request,
} from '@playwright/test';

const API_URL = process.env.E2E_API_URL || 'http://localhost:4000';
const APP_URL = process.env.E2E_APP_URL || 'http://localhost:3000';
const TEST_EMAIL = process.env.E2E_USER_EMAIL || 'yusufredwan98@gmail.com';
const TEST_PASSWORD = process.env.E2E_USER_PASSWORD || '';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string };
}

/**
 * Login via API and inject cookies into context.
 * Only used for tests that explicitly need a fresh login (e.g. auth flow tests).
 * Most tests should rely on storageState from global-setup instead.
 */
async function loginViaAPI(context: BrowserContext): Promise<AuthTokens> {
  const response = await context.request.post(`${API_URL}/api/auth/login`, {
    data: { email: TEST_EMAIL, password: TEST_PASSWORD },
  });

  if (!response.ok()) {
    throw new Error(`Login failed: ${response.status()} ${await response.text()}`);
  }

  const body = await response.json();
  const { accessToken, refreshToken, user } = body.data;

  await context.addCookies([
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
  ]);

  return { accessToken, refreshToken, user };
}

export const test = base.extend<{
  authedPage: Page;
  auth: AuthTokens;
  apiURL: string;
  appURL: string;
  apiContext: APIRequestContext;
}>({
  apiURL: [API_URL, { option: true }],
  appURL: [APP_URL, { option: true }],

  // Provides an APIRequestContext with auth cookies + CSRF header for direct API calls
  apiContext: async ({ context }, use) => {
    const cookies = await context.cookies();
    const accessToken = cookies.find((c) => c.name === 'dl_access_token')?.value || '';
    const csrfToken = cookies.find((c) => c.name === 'dl_csrf_token')?.value || '';

    const cookieStr = [
      `dl_access_token=${accessToken}`,
      csrfToken ? `dl_csrf_token=${csrfToken}` : '',
    ]
      .filter(Boolean)
      .join('; ');

    const ctx = await request.newContext({
      baseURL: API_URL,
      extraHTTPHeaders: {
        'Content-Type': 'application/json',
        Cookie: cookieStr,
        ...(csrfToken ? { 'x-csrf-token': csrfToken } : {}),
      },
    });

    await use(ctx);
    await ctx.dispose();
  },

  auth: async ({ context }, use) => {
    // Auth cookies come from storageState (global-setup.ts).
    // Parse the token from the stored cookies to provide user info.
    const cookies = await context.cookies();
    const accessCookie = cookies.find((c) => c.name === 'dl_access_token');
    if (accessCookie) {
      try {
        const parts = accessCookie.value.split('.');
        const payload = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/')));
        await use({
          accessToken: accessCookie.value,
          refreshToken: cookies.find((c) => c.name === 'dl_refresh_token')?.value || '',
          user: { id: payload.sub, email: payload.email, name: payload.email },
        });
        return;
      } catch {}
    }
    // Fallback: login via API (shouldn't normally happen)
    const tokens = await loginViaAPI(context);
    await use(tokens);
  },

  // authedPage simply uses the page — cookies already set via storageState
  authedPage: async ({ page }, use) => {
    await use(page);
  },
});

export { expect } from '@playwright/test';
export { API_URL, APP_URL, TEST_EMAIL, TEST_PASSWORD, loginViaAPI };
