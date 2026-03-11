import type { Page } from '@playwright/test';

export const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

// Fake JWT with exp far in the future (middleware only checks exp, not signature)
const FAKE_JWT =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.' +
  btoa(
    JSON.stringify({
      sub: 'test-user-id',
      exp: Math.floor(Date.now() / 1000) + 86400,
      aud: 'authenticated',
    })
  ).replace(/=/g, '') +
  '.fake-signature';

export async function mockAuthenticatedUser(page: Page): Promise<void> {
  await page
    .context()
    .addCookies([{ name: 'dl_access_token', value: FAKE_JWT, domain: 'localhost', path: '/' }]);

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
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
    })
  );
}

export async function mockAllEndpoints(page: Page, passthrough: string[] = []): Promise<void> {
  await page.route(`${API_ORIGIN}/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || passthrough.some((p) => url.includes(p))) {
      route.fallback();
      return;
    }
    if (url.includes('/socket.io')) {
      route.abort();
      return;
    }
    // Return null for singular endpoints so truthy checks fail
    if (url.includes('/latest') || url.includes('/status')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null }),
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}
