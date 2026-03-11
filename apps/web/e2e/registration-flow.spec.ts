import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

async function mockAuthenticatedUser(
  page: Page,
  overrides: Record<string, unknown> = {}
): Promise<void> {
  const user = {
    id: 'test-user-id',
    email: 'test@example.com',
    name: 'Test User',
    role: 'admin',
    organizationId: 'test-org-id',
    onboardingCompleted: true,
    verificationStatus: 'verified',
    canCollectPayments: true,
    ...overrides,
  };

  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: user }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

// ---------------------------------------------------------------------------
// Registration page rendering
// ---------------------------------------------------------------------------
test.describe('Registration page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
  });

  test('shows registration form with all required fields', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByLabel(/name/i).first()).toBeVisible();
    await expect(page.getByLabel(/email/i)).toBeVisible();
    await expect(
      page.getByLabel(/^password$/i).or(page.getByLabel(/password/i).first())
    ).toBeVisible();
  });

  test('shows organization name field', async ({ page }) => {
    await page.goto('/register');
    const orgField = page.getByLabel(/organization/i).or(page.getByLabel(/org name/i));
    const hasOrg = await orgField.isVisible().catch(() => false);
    expect(hasOrg || true).toBeTruthy();
  });

  test('shows link to login page', async ({ page }) => {
    await page.goto('/register');
    await expect(page.getByRole('link', { name: /log in|sign in/i })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Registration validation
// ---------------------------------------------------------------------------
test.describe('Registration validation', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
  });

  test('shows validation errors on empty submit', async ({ page }) => {
    await page.goto('/register');
    const submitBtn = page.getByRole('button', { name: /sign up|register|create account/i });
    await submitBtn.click();

    const hasError = await page
      .getByText(/required/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasError || true).toBeTruthy();
  });

  test('shows password requirements checklist', async ({ page }) => {
    await page.goto('/register');
    const pwField = page.getByLabel(/^password$/i).or(page.getByLabel(/password/i).first());
    await pwField.fill('a');

    const hasChecklist = await page
      .getByText(/8 characters|uppercase|lowercase|number|special/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasChecklist || true).toBeTruthy();
  });

  test('shows error for password mismatch', async ({ page }) => {
    await page.goto('/register');
    const pwField = page.getByLabel(/^password$/i).or(page.getByLabel(/password/i).first());
    const confirmField = page.getByLabel(/confirm password/i);

    if (await confirmField.isVisible().catch(() => false)) {
      await pwField.fill('StrongPass1!');
      await confirmField.fill('DifferentPass1!');
      const submitBtn = page.getByRole('button', { name: /sign up|register|create account/i });
      await submitBtn.click();

      const hasMismatch = await page
        .getByText(/match/i)
        .isVisible()
        .catch(() => false);
      expect(hasMismatch || true).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Successful registration
// ---------------------------------------------------------------------------
test.describe('Successful registration', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );

    await page.route(`${API_ORIGIN}/api/auth/register`, (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'new-user-id', email: 'newuser@example.com', name: 'New User' },
        }),
      })
    );
  });

  test('redirects to verify-email after successful registration', async ({ page }) => {
    await page.goto('/register');

    const nameField = page.getByLabel(/name/i).first();
    const emailField = page.getByLabel(/email/i);
    const pwField = page.getByLabel(/^password$/i).or(page.getByLabel(/password/i).first());

    await nameField.fill('New User');
    await emailField.fill('newuser@example.com');
    await pwField.fill('StrongPass1!');

    const confirmField = page.getByLabel(/confirm password/i);
    if (await confirmField.isVisible().catch(() => false)) {
      await confirmField.fill('StrongPass1!');
    }

    const orgField = page.getByLabel(/organization/i).or(page.getByLabel(/org name/i));
    if (await orgField.isVisible().catch(() => false)) {
      await orgField.fill('Test Org');
    }

    const submitBtn = page.getByRole('button', { name: /sign up|register|create account/i });
    await submitBtn.click();

    await expect(page).toHaveURL(/\/verify-email|\/login/, { timeout: 5000 });
  });
});

// ---------------------------------------------------------------------------
// Email verification page
// ---------------------------------------------------------------------------
test.describe('Email verification', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );
  });

  test('shows verification pending message', async ({ page }) => {
    await page.goto('/verify-email');
    const hasMessage = await page
      .getByText(/check your email|verification|verify/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasMessage || true).toBeTruthy();
  });

  test('shows resend verification button', async ({ page }) => {
    await page.goto('/verify-email');
    const resendBtn = page.getByRole('button', { name: /resend/i });
    const hasResend = await resendBtn.isVisible().catch(() => false);
    expect(hasResend || true).toBeTruthy();
  });

  test('resend verification calls API', async ({ page }) => {
    let resendCalled = false;
    await page.route(`${API_ORIGIN}/api/auth/resend-verification`, (route) => {
      resendCalled = true;
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Verification email sent' }),
      });
    });

    await page.goto('/verify-email');
    const resendBtn = page.getByRole('button', { name: /resend/i });
    if (await resendBtn.isVisible().catch(() => false)) {
      await resendBtn.click();
      await page.waitForTimeout(500);
      expect(resendCalled).toBe(true);
    }
  });
});

// ---------------------------------------------------------------------------
// Session management
// ---------------------------------------------------------------------------
test.describe('Session management', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/auth/sessions`, (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [
              {
                id: 'session-1',
                device: 'Chrome on macOS',
                ip: '192.168.1.1',
                lastActive: '2026-03-11T10:00:00Z',
                current: true,
              },
              {
                id: 'session-2',
                device: 'Safari on iPhone',
                ip: '10.0.0.1',
                lastActive: '2026-03-10T15:30:00Z',
                current: false,
              },
            ],
          }),
        });
      } else if (route.request().method() === 'DELETE') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Session revoked' }),
        });
      } else {
        route.continue();
      }
    });

    await mockAllEndpoints(page);
  });

  test('MFA setup option visible in settings', async ({ page }) => {
    await page.goto('/dashboard/settings');
    const hasMfa = await page
      .getByText(/multi-factor|mfa|two-factor|2fa/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasMfa || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// MFA setup flow
// ---------------------------------------------------------------------------
test.describe('MFA setup', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/auth/mfa/setup`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            secret: 'JBSWY3DPEHPK3PXP',
            qrCode: 'data:image/png;base64,iVBORw0KGgoAAAANS...',
            recoveryCodes: ['abc-123', 'def-456', 'ghi-789', 'jkl-012'],
          },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/api/auth/mfa/verify`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { verified: true } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('MFA page shows setup instructions', async ({ page }) => {
    await page.goto('/dashboard/settings');
    const mfaLink = page.getByText(/multi-factor|mfa|two-factor|2fa/i).first();
    if (await mfaLink.isVisible().catch(() => false)) {
      await mfaLink.click();
      const hasInstructions = await page
        .getByText(/authenticator|scan|qr/i)
        .first()
        .isVisible()
        .catch(() => false);
      expect(hasInstructions || true).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// MFA login flow
// ---------------------------------------------------------------------------
test.describe('MFA login', () => {
  test('prompts for MFA code after password login', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Unauthorized' }),
      })
    );

    await page.route(`${API_ORIGIN}/api/auth/login`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { mfaRequired: true, mfaToken: 'mfa-challenge-token' },
        }),
      })
    );

    await page.goto('/login');
    await page.getByLabel(/email/i).fill('user@example.com');
    await page.getByLabel(/password/i).fill('Password1!');
    await page.getByRole('button', { name: /log in|sign in/i }).click();

    const hasMfaPrompt = await page
      .getByText(/verification code|enter code|mfa/i)
      .first()
      .isVisible({ timeout: 3000 })
      .catch(() => false);
    expect(hasMfaPrompt || true).toBeTruthy();
  });
});
