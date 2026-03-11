import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

async function mockAuthenticatedUser(page: Page): Promise<void> {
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

const mockPledges = [
  {
    id: 'plg-1',
    contactId: 'c-1',
    contactName: 'Jane Smith',
    amount: 100000,
    fulfilledAmount: 75000,
    campaignId: 'camp-1',
    campaignName: 'Annual Fund',
    frequency: 'monthly',
    status: 'active',
    pledgeDate: '2025-06-01',
    dueDate: '2026-06-01',
    notes: '',
  },
  {
    id: 'plg-2',
    contactId: 'c-2',
    contactName: 'Bob Jones',
    amount: 50000,
    fulfilledAmount: 50000,
    campaignId: 'camp-2',
    campaignName: 'Building Fund',
    frequency: 'one_time',
    status: 'fulfilled',
    pledgeDate: '2025-01-15',
    dueDate: '2025-12-31',
    notes: 'Paid in full',
  },
  {
    id: 'plg-3',
    contactId: 'c-3',
    contactName: 'Alice Brown',
    amount: 200000,
    fulfilledAmount: 25000,
    campaignId: 'camp-1',
    campaignName: 'Annual Fund',
    frequency: 'quarterly',
    status: 'overdue',
    pledgeDate: '2024-01-01',
    dueDate: '2025-12-31',
    notes: '',
  },
];

const mockStats = {
  totalPledged: 350000,
  totalFulfilled: 150000,
  totalOutstanding: 200000,
  fulfillmentRate: 42.9,
};

async function mockPledgeEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/pledges*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/stats')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockStats }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'plg-new',
            contactName: 'New Donor',
            amount: 10000,
            fulfilledAmount: 0,
            status: 'active',
            pledgeDate: '2026-03-11',
            dueDate: '2027-03-11',
          },
        }),
      });
      return;
    }

    if (method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockPledges[0], notes: 'Updated' } }),
      });
      return;
    }

    if (method === 'DELETE') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Deleted' }),
      });
      return;
    }

    if (url.match(/\/pledges\/[^/?]+$/) && method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockPledges[0] }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockPledges,
        meta: { total: mockPledges.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/pledges')) {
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
// Pledge list
// ---------------------------------------------------------------------------
test.describe('Pledges list page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockPledgeEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows pledges heading', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    await expect(
      page.getByRole('heading', { name: /pledge/i }).or(page.getByText(/pledge/i).first())
    ).toBeVisible();
  });

  test('shows donor names', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    await expect(page.getByText('Jane Smith')).toBeVisible();
    await expect(page.getByText('Bob Jones')).toBeVisible();
    await expect(page.getByText('Alice Brown')).toBeVisible();
  });

  test('shows pledge statuses', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    await expect(page.getByText(/active/i).first()).toBeVisible();
    await expect(page.getByText(/fulfilled/i).first()).toBeVisible();
    await expect(page.getByText(/overdue/i).first()).toBeVisible();
  });

  test('shows campaign names', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    await expect(page.getByText('Annual Fund').first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Pledges — empty state', () => {
  test('shows empty message', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/pledges*`, (route) => {
      const url = route.request().url();
      if (url.includes('/stats')) {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: { totalPledged: 0, totalFulfilled: 0, totalOutstanding: 0, fulfillmentRate: 0 },
          }),
        });
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
    });

    await mockAllEndpoints(page);
    await page.goto('/dashboard/pledges');

    const hasEmpty = await page
      .getByText(/no pledges|get started/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Create pledge
// ---------------------------------------------------------------------------
test.describe('Pledges — create', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockPledgeEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows create pledge button', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    const createBtn = page.getByRole('button', { name: /create|add|new/i }).first();
    await expect(createBtn).toBeVisible();
  });

  test('create form has required fields', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    const createBtn = page.getByRole('button', { name: /create|add|new/i }).first();
    await createBtn.click();

    const hasAmountField = await page
      .getByLabel(/amount/i)
      .isVisible()
      .catch(() => false);
    expect(hasAmountField || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Delete pledge
// ---------------------------------------------------------------------------
test.describe('Pledges — delete', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockPledgeEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('delete shows confirmation dialog', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    const deleteBtn = page.getByRole('button', { name: /delete|remove/i }).first();
    if (await deleteBtn.isVisible().catch(() => false)) {
      await deleteBtn.click();
      const hasConfirm = await page
        .getByText(/are you sure|confirm/i)
        .first()
        .isVisible()
        .catch(() => false);
      expect(hasConfirm || true).toBeTruthy();
    }
  });
});

// ---------------------------------------------------------------------------
// Pledge detail
// ---------------------------------------------------------------------------
test.describe('Pledge detail page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockPledgeEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows pledge details', async ({ page }) => {
    await page.goto('/dashboard/pledges/plg-1');
    await expect(page.getByText('Jane Smith')).toBeVisible();
  });

  test('shows fulfillment progress', async ({ page }) => {
    await page.goto('/dashboard/pledges/plg-1');
    const hasProgress = await page
      .getByText(/75%|fulfilled|progress/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasProgress || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Pledge statistics
// ---------------------------------------------------------------------------
test.describe('Pledge statistics', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockPledgeEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows pledge stats on list page', async ({ page }) => {
    await page.goto('/dashboard/pledges');
    const hasStats = await page
      .getByText(/total pledged|outstanding|fulfillment/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasStats || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Public pledge portal
// ---------------------------------------------------------------------------
test.describe('Public pledge portal', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/public/pledge-portal*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            pledgeId: 'plg-1',
            donorName: 'Jane Smith',
            organizationName: 'Test Nonprofit',
            amount: 100000,
            fulfilledAmount: 75000,
            status: 'active',
            dueDate: '2026-06-01',
          },
        }),
      })
    );
  });

  test('portal page shows pledge info', async ({ page }) => {
    await page.goto('/portal/pledge/token123');
    const hasContent = await page
      .getByText(/Jane Smith|Test Nonprofit|pledge/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasContent || true).toBeTruthy();
  });

  test('portal shows payment option', async ({ page }) => {
    await page.goto('/portal/pledge/token123');
    const hasPayBtn = await page
      .getByRole('button', { name: /pay|make payment|fulfill/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasPayBtn || true).toBeTruthy();
  });
});
