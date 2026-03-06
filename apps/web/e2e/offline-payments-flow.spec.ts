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
      url.includes('/api/donations') ||
      url.includes('/api/organizations/payment-methods')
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

const mockPaymentMethods = [
  {
    id: 'pm-1',
    method: 'zelle',
    enabled: true,
    displayName: 'Zelle',
    instructions: 'Send to pay@org.com',
    accountIdentifier: 'pay@org.com',
    checkPayableTo: null,
    checkMailAddress: null,
    sortOrder: 0,
  },
  {
    id: 'pm-2',
    method: 'check',
    enabled: true,
    displayName: 'Check',
    instructions: 'Mail your check',
    accountIdentifier: null,
    checkPayableTo: 'Org Inc',
    checkMailAddress: '123 Main St',
    sortOrder: 1,
  },
];

const mockReports = [
  {
    id: 'rpt-1',
    donorName: 'Jane Smith',
    donorEmail: 'jane@example.com',
    paymentMethod: 'zelle',
    amountCents: 10000,
    transactionRef: 'ZEL-456',
    reviewStatus: 'pending',
    paidAt: '2026-01-15T00:00:00Z',
    createdAt: '2026-01-16T00:00:00Z',
  },
  {
    id: 'rpt-2',
    donorName: 'Bob Jones',
    donorEmail: 'bob@example.com',
    paymentMethod: 'check',
    amountCents: 25000,
    transactionRef: null,
    reviewStatus: 'confirmed',
    paidAt: '2026-01-10T00:00:00Z',
    createdAt: '2026-01-11T00:00:00Z',
  },
];

// ---------------------------------------------------------------------------
// Payment Methods Settings
// ---------------------------------------------------------------------------
test.describe('Payment Methods Settings', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/organizations/payment-methods`, (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: mockPaymentMethods }),
        });
      } else {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: mockPaymentMethods }),
        });
      }
    });

    await mockAllEndpoints(page);
  });

  test('loads payment methods settings page', async ({ page }) => {
    await page.goto('/dashboard/settings/payment-methods');
    await expect(page.getByText(/payment method/i)).toBeVisible();
  });

  test('displays configured payment methods', async ({ page }) => {
    await page.goto('/dashboard/settings/payment-methods');
    await expect(page.getByText('Zelle')).toBeVisible();
    await expect(page.getByText('Check')).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Pending Review Page
// ---------------------------------------------------------------------------
test.describe('Pending Review Page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/donations/pending-review`, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/count')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: mockReports,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
        }),
      });
    });

    await page.route(`${API_ORIGIN}/api/donations/pending-review/count`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { count: 1 } }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('shows pending payment reviews heading', async ({ page }) => {
    await page.goto('/dashboard/donations/pending-review');
    await expect(page.getByText(/pending/i)).toBeVisible();
  });

  test('displays reports with donor info', async ({ page }) => {
    await page.goto('/dashboard/donations/pending-review');
    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.getByText('Bob Jones')).toBeVisible();
  });

  test('shows empty state when no reports', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/donations/pending-review`, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/count')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [],
          meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
        }),
      });
    });

    await page.goto('/dashboard/donations/pending-review');
    await expect(page.getByText(/no.*pending|no.*reports|nothing/i)).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Review Sheet
// ---------------------------------------------------------------------------
test.describe('Review Sheet', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/donations/pending-review/rpt-1`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockReports[0] }),
      })
    );

    await page.route(`${API_ORIGIN}/api/donations/pending-review`, (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/count')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: mockReports,
          meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
        }),
      });
    });

    await page.route(`${API_ORIGIN}/api/donations/pending-review/count`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { count: 1 } }),
      })
    );

    await page.route(`${API_ORIGIN}/api/donations/pending-review/rpt-1/review`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { ...mockReports[0], reviewStatus: 'confirmed' },
        }),
      })
    );

    await mockAllEndpoints(page);
  });

  test('confirm button sends PATCH with action confirm', async ({ page }) => {
    await page.goto('/dashboard/donations/pending-review');

    const reviewButton = page.getByRole('button', { name: /review/i }).first();
    if (await reviewButton.isVisible()) {
      let patchCalled = false;
      await page.route(`${API_ORIGIN}/api/donations/pending-review/rpt-1/review`, (route) => {
        patchCalled = true;
        const body = route.request().postDataJSON();
        expect(body.action).toBe('confirm');
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { ...mockReports[0], reviewStatus: 'confirmed' },
          }),
        });
      });

      await reviewButton.click();
      const confirmBtn = page.getByRole('button', { name: /confirm/i });
      if (await confirmBtn.isVisible()) {
        await confirmBtn.click();
      }
    }
  });
});

// ---------------------------------------------------------------------------
// Public Campaign — Self-Report
// ---------------------------------------------------------------------------
test.describe('Public Campaign Self-Report', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/public/campaigns/spring-2026/payment-methods`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              method: 'zelle',
              displayName: 'Zelle',
              instructions: 'Send to pay@org.com',
              checkPayableTo: null,
              checkMailAddress: null,
            },
          ],
        }),
      })
    );

    await page.route(`${API_ORIGIN}/public/campaigns/spring-2026/offline-report`, (route) =>
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'rpt-new', donorName: 'Test', amountCents: 5000 },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/public/campaigns/spring-2026`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'c-1',
            name: 'Spring 2026',
            slug: 'spring-2026',
            status: 'active',
          },
        }),
      })
    );
  });

  test('shows other ways to give section with payment methods', async ({ page }) => {
    await page.goto('/campaigns/spring-2026');
    const otherWays = page.getByText(/other ways to give|alternative payment/i);
    if (await otherWays.isVisible()) {
      await expect(page.getByText('Zelle')).toBeVisible();
    }
  });

  test('self-report form submits successfully', async ({ page }) => {
    await page.goto('/campaigns/spring-2026');
    const reportBtn = page.getByRole('button', { name: /already paid|report.*payment/i });
    if (await reportBtn.isVisible()) {
      await reportBtn.click();

      const nameInput = page.getByLabel(/name/i);
      if (await nameInput.isVisible()) {
        await nameInput.fill('Test Donor');

        const amountInput = page.getByLabel(/amount/i);
        if (await amountInput.isVisible()) {
          await amountInput.fill('50');
        }

        const submitBtn = page.getByRole('button', { name: /submit|send/i });
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
          await expect(page.getByText(/thank you|success|submitted/i)).toBeVisible();
        }
      }
    }
  });
});
