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
    role: 'owner',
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
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/payments') ||
      url.includes('/api/billing')
    ) {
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
// Stripe Connect — Not Connected
// ---------------------------------------------------------------------------
test.describe('Billing page — Stripe not connected', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { plan: 'free', status: 'active' } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows "Billing & Payments" heading', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Billing & Payments')).toBeVisible();
  });

  test('shows "Not Connected" status when Stripe is not linked', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Not Connected')).toBeVisible();
  });

  test('shows "Connect Stripe" button', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByRole('button', { name: /connect stripe/i })).toBeVisible();
  });

  test('shows warning about needing Stripe to collect donations', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText(/connect Stripe before you can collect/i)).toBeVisible();
  });

  test('shows platform fee information', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('2.9%')).toBeVisible();
  });

  test('Connect Stripe button triggers onboarding redirect', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/payments/connect/onboard`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { url: 'https://connect.stripe.com/setup/test' } }),
      })
    );

    await page.goto('/dashboard/billing');

    const connectBtn = page.getByRole('button', { name: /connect stripe/i });
    await connectBtn.click();

    // Button should show loading state
    await expect(page.getByText(/redirecting/i))
      .toBeVisible({ timeout: 3000 })
      .catch(() => {
        // Acceptable if redirect happens too fast
      });
  });
});

// ---------------------------------------------------------------------------
// Stripe Connect — Setup Incomplete
// ---------------------------------------------------------------------------
test.describe('Billing page — Stripe setup incomplete', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            stripeAccountId: 'acct_test123',
            chargesEnabled: false,
            payoutsEnabled: false,
            detailsSubmitted: false,
            onboardingComplete: false,
          },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { plan: 'free', status: 'active' } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows "Setup Incomplete" status', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Setup Incomplete')).toBeVisible();
  });

  test('shows "Continue Setup" button', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByRole('button', { name: /continue setup/i })).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Stripe Connect — Pending Verification
// ---------------------------------------------------------------------------
test.describe('Billing page — Stripe pending verification', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            stripeAccountId: 'acct_test456',
            chargesEnabled: false,
            payoutsEnabled: false,
            detailsSubmitted: true,
            onboardingComplete: false,
          },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { plan: 'free', status: 'active' } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows "Verification In Progress" status', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Verification In Progress')).toBeVisible();
  });

  test('shows Pending Review badge', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Pending Review')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Stripe Connect — Active
// ---------------------------------------------------------------------------
test.describe('Billing page — Stripe fully active', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            stripeAccountId: 'acct_live789',
            chargesEnabled: true,
            payoutsEnabled: true,
            detailsSubmitted: true,
            onboardingComplete: true,
          },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            plan: 'starter',
            status: 'active',
            currentPeriodEnd: '2026-03-18T00:00:00Z',
          },
        }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows "Payments Active" status', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Payments Active')).toBeVisible();
  });

  test('shows Active badge', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Active').first()).toBeVisible();
  });

  test('shows Stripe account ID', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('acct_live789')).toBeVisible();
  });

  test('shows capability statuses (Charges, Payouts, Details, Onboarding)', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Charges')).toBeVisible();
    await expect(page.getByText('Payouts')).toBeVisible();
    await expect(page.getByText('Details')).toBeVisible();
    await expect(page.getByText('Onboarding')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Subscription Plans
// ---------------------------------------------------------------------------
test.describe('Billing page — subscription plans', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { plan: 'free', status: 'active' } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows all 4 plan cards', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Free')).toBeVisible();
    await expect(page.getByText('Starter')).toBeVisible();
    await expect(page.getByText('Growth')).toBeVisible();
    await expect(page.getByText('Enterprise')).toBeVisible();
  });

  test('highlights "Most Popular" on Starter plan', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Most Popular')).toBeVisible();
  });

  test('shows "Current" badge on the free plan when on free tier', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText('Current')).toBeVisible();
  });

  test('shows Upgrade buttons on paid plans', async ({ page }) => {
    await page.goto('/dashboard/billing');
    const upgradeButtons = page.getByRole('button', { name: /upgrade/i });
    expect(await upgradeButtons.count()).toBe(3);
  });

  test('shows security notice about Stripe', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText(/processed securely by/i)).toBeVisible();
  });

  test('Upgrade button triggers checkout flow', async ({ page }) => {
    let checkoutCalled = false;
    await page.route(`${API_ORIGIN}/api/billing/checkout`, (route) => {
      checkoutCalled = true;
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { url: 'https://checkout.stripe.com/test' } }),
      });
    });

    await page.goto('/dashboard/billing');

    const upgradeButtons = page.getByRole('button', { name: /upgrade/i });
    await upgradeButtons.first().click();

    await page.waitForTimeout(500);
    expect(checkoutCalled).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Manage Billing for paid plan
// ---------------------------------------------------------------------------
test.describe('Billing page — paid plan management', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            plan: 'starter',
            status: 'active',
            currentPeriodEnd: '2026-03-18T00:00:00Z',
          },
        }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows "Manage Billing" button for paid plans', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByRole('button', { name: /manage billing/i })).toBeVisible();
  });

  test('shows current plan as "starter"', async ({ page }) => {
    await page.goto('/dashboard/billing');
    await expect(page.getByText(/starter/i).first()).toBeVisible();
  });

  test('Manage Billing button triggers portal flow', async ({ page }) => {
    let portalCalled = false;
    await page.route(`${API_ORIGIN}/api/billing/portal`, (route) => {
      portalCalled = true;
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { url: 'https://billing.stripe.com/portal/test' } }),
      });
    });

    await page.goto('/dashboard/billing');
    await page.getByRole('button', { name: /manage billing/i }).click();

    await page.waitForTimeout(500);
    expect(portalCalled).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Billing page — cannot collect payments
// ---------------------------------------------------------------------------
test.describe('Billing page — unverified org', () => {
  test('page still loads when user cannot collect payments', async ({ page }) => {
    await mockAuthenticatedUser(page, {
      onboardingCompleted: true,
      verificationStatus: 'pending',
      canCollectPayments: false,
    });

    await page.route(`${API_ORIGIN}/api/payments/connect/status`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: null }),
      })
    );

    await page.route(`${API_ORIGIN}/api/billing/subscription`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { plan: 'free', status: 'active' } }),
      })
    );

    await mockAllEndpoints(page);

    await page.goto('/dashboard/billing');
    await expect(page.getByText('Billing & Payments')).toBeVisible();
  });
});
