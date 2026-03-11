import { test as base, type Page, type APIRequestContext, request } from '@playwright/test';
import { login, loginViaAPI, API_URL, TEST_EMAIL, TEST_PASSWORD } from './auth';

export { expect } from '@playwright/test';

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  user: { id: string; email: string; name: string };
}

export const test = base.extend<{
  authenticatedPage: Page;
  auth: AuthTokens;
  apiURL: string;
  apiContext: APIRequestContext;
}>({
  apiURL: [API_URL, { option: true }],

  /**
   * Provides an APIRequestContext with auth cookies + CSRF header
   * for direct API calls in tests.
   */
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

  /**
   * Auth fixture: parses user info from storageState cookies.
   * Falls back to API login if cookies are missing.
   */
  auth: async ({ context }, use) => {
    const cookies = await context.cookies();
    const accessCookie = cookies.find((c) => c.name === 'dl_access_token');
    if (accessCookie) {
      try {
        const parts = accessCookie.value.split('.');
        const payload = JSON.parse(atob(parts[1]!.replace(/-/g, '+').replace(/_/g, '/')));
        await use({
          accessToken: accessCookie.value,
          refreshToken: cookies.find((c) => c.name === 'dl_refresh_token')?.value || '',
          user: {
            id: payload.sub,
            email: payload.email,
            name: payload.email,
          },
        });
        return;
      } catch {}
    }
    const tokens = await loginViaAPI(context);
    await use(tokens);
  },

  /**
   * authenticatedPage: a page with auth cookies already set via storageState.
   */
  authenticatedPage: async ({ page }, use) => {
    await use(page);
  },
});

export { login, loginViaAPI, TEST_EMAIL, TEST_PASSWORD, API_URL };
