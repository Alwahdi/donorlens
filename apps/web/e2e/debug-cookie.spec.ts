import { test, expect } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

test('debug cookies and auth', async ({ page }) => {
  const cookies = await page.context().cookies();
  console.log(
    'Initial cookies (from storageState):',
    cookies.map((c) => c.name)
  );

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

  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: null }),
    });
  });

  // Listen for request failures
  page.on('requestfailed', (req) =>
    console.log('REQUEST FAILED:', req.url(), req.failure()?.errorText)
  );
  page.on('response', (res) => {
    if (res.status() >= 400) console.log('ERROR RESPONSE:', res.url(), res.status());
  });

  await page.goto('/dashboard/campaigns', { waitUntil: 'load', timeout: 45000 });
  console.log('Final URL:', page.url());

  const finalCookies = await page.context().cookies();
  console.log(
    'Final cookies:',
    finalCookies.map((c) => ({ name: c.name, expires: c.expires }))
  );

  expect(page.url()).toContain('/dashboard/campaigns');
});
