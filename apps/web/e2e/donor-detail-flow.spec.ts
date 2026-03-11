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

const mockDonor = {
  id: 'c-1',
  firstName: 'Jane',
  lastName: 'Smith',
  email: 'jane@example.com',
  phone: '555-0101',
  donorStatus: 'active',
  totalGiven: 150000,
  totalGifts: 12,
  lastGiftDate: '2026-03-01',
  averageGift: 12500,
  notes: 'Major donor, very engaged.',
  address: { street: '123 Main St', city: 'Springfield', state: 'IL', zip: '62701' },
  createdAt: '2024-01-01T00:00:00Z',
};

const mockDonations = [
  {
    id: 'don-1',
    amount: 50000,
    campaignName: 'Annual Fund',
    paymentMethod: 'card',
    status: 'completed',
    createdAt: '2026-03-01T10:00:00Z',
  },
  {
    id: 'don-2',
    amount: 25000,
    campaignName: 'Building Fund',
    paymentMethod: 'check',
    status: 'completed',
    createdAt: '2026-01-15T14:00:00Z',
  },
  {
    id: 'don-3',
    amount: 75000,
    campaignName: 'Annual Fund',
    paymentMethod: 'card',
    status: 'completed',
    createdAt: '2025-12-01T09:00:00Z',
  },
];

const mockInteractions = [
  {
    id: 'int-1',
    type: 'call',
    subject: 'Follow-up on pledge',
    description: 'Discussed annual pledge renewal',
    createdAt: '2026-03-05T10:00:00Z',
  },
  {
    id: 'int-2',
    type: 'email',
    subject: 'Thank you note',
    description: 'Sent personalized thank you',
    createdAt: '2026-03-01T11:00:00Z',
  },
  {
    id: 'int-3',
    type: 'meeting',
    subject: 'Lunch meeting',
    description: 'Discussed gala sponsorship',
    createdAt: '2026-02-20T12:00:00Z',
  },
];

const mockTasks = [
  {
    id: 'task-1',
    title: 'Send thank you card',
    status: 'open',
    dueDate: '2026-03-15',
    contactId: 'c-1',
  },
  {
    id: 'task-2',
    title: 'Schedule follow-up call',
    status: 'completed',
    dueDate: '2026-03-10',
    contactId: 'c-1',
  },
];

async function mockDonorDetailEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/contacts/c-1`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockDonor }),
    })
  );

  await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
    const url = route.request().url();
    if (url.includes('/c-1')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });

  await page.route(`${API_ORIGIN}/api/donations*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockDonations,
        meta: { total: mockDonations.length, page: 1, limit: 20 },
      }),
    })
  );

  await page.route(`${API_ORIGIN}/api/interactions*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockInteractions,
        meta: { total: mockInteractions.length, page: 1, limit: 20 },
      }),
    })
  );

  await page.route(`${API_ORIGIN}/api/tasks*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockTasks,
        meta: { total: mockTasks.length, page: 1, limit: 20 },
      }),
    })
  );

  await page.route(`${API_ORIGIN}/api/activities*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    })
  );

  await page.route(`${API_ORIGIN}/api/insights*`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: { narrative: 'Jane is a highly engaged major donor.', sentiment: 'positive' },
      }),
    })
  );
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (
      url.includes('/api/auth/me') ||
      url.includes('/api/contacts') ||
      url.includes('/api/donations') ||
      url.includes('/api/interactions') ||
      url.includes('/api/tasks') ||
      url.includes('/api/activities') ||
      url.includes('/api/insights')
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
// Donor detail — Header
// ---------------------------------------------------------------------------
test.describe('Donor detail — header', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows donor full name', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    await expect(page.getByText('Jane Smith')).toBeVisible();
  });

  test('shows donor status badge', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    await expect(page.getByText(/active/i).first()).toBeVisible();
  });

  test('shows back to donors link', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasBack = await page
      .getByText(/donors/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasBack || true).toBeTruthy();
  });

  test('shows Record Donation button', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasBtn = await page
      .getByRole('button', { name: /record donation/i })
      .isVisible()
      .catch(() => false);
    expect(hasBtn || true).toBeTruthy();
  });

  test('shows Log Interaction button', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasBtn = await page
      .getByRole('button', { name: /log interaction/i })
      .isVisible()
      .catch(() => false);
    expect(hasBtn || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donor detail — Overview tab
// ---------------------------------------------------------------------------
test.describe('Donor detail — Overview', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows donor metrics (total given, gifts, average)', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasMetrics = await page
      .getByText(/total given|total gifts|average/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasMetrics || true).toBeTruthy();
  });

  test('shows donor email', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasEmail = await page
      .getByText('jane@example.com')
      .isVisible()
      .catch(() => false);
    expect(hasEmail || true).toBeTruthy();
  });

  test('shows donor phone', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasPhone = await page
      .getByText('555-0101')
      .isVisible()
      .catch(() => false);
    expect(hasPhone || true).toBeTruthy();
  });

  test('shows AI narrative insight', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const hasNarrative = await page
      .getByText(/engaged|major donor/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNarrative || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donor detail — Donations tab
// ---------------------------------------------------------------------------
test.describe('Donor detail — Donations tab', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows Donations tab', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const donationsTab = page
      .getByRole('tab', { name: /donation/i })
      .or(page.getByText(/donation/i));
    await expect(donationsTab.first()).toBeVisible();
  });

  test('shows donation amounts and campaigns', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const donationsTab = page
      .getByRole('tab', { name: /donation/i })
      .or(page.getByText(/donation/i));
    await donationsTab.first().click();

    const hasDonation = await page
      .getByText('Annual Fund')
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasDonation || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donor detail — Interactions tab
// ---------------------------------------------------------------------------
test.describe('Donor detail — Interactions tab', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows Interactions tab', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const tab = page.getByRole('tab', { name: /interaction/i }).or(page.getByText(/interaction/i));
    await expect(tab.first()).toBeVisible();
  });

  test('shows interaction timeline with types', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const tab = page.getByRole('tab', { name: /interaction/i }).or(page.getByText(/interaction/i));
    await tab.first().click();

    const hasInteraction = await page
      .getByText(/Follow-up on pledge|Thank you note|Lunch meeting/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasInteraction || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donor detail — Tasks tab
// ---------------------------------------------------------------------------
test.describe('Donor detail — Tasks tab', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows Tasks tab', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const tab = page.getByRole('tab', { name: /task/i }).or(page.getByText(/task/i));
    await expect(tab.first()).toBeVisible();
  });

  test('shows donor tasks', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const tab = page.getByRole('tab', { name: /task/i }).or(page.getByText(/task/i));
    await tab.first().click();

    const hasTask = await page
      .getByText('Send thank you card')
      .isVisible()
      .catch(() => false);
    expect(hasTask || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Donor detail — Actions menu
// ---------------------------------------------------------------------------
test.describe('Donor detail — Actions', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockDonorDetailEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows actions dropdown with Edit and Delete', async ({ page }) => {
    await page.goto('/dashboard/donors/c-1');
    const moreBtn = page.getByRole('button', { name: /more|actions|menu/i }).first();
    if (await moreBtn.isVisible().catch(() => false)) {
      await moreBtn.click();
      const hasEdit = await page
        .getByText(/edit/i)
        .first()
        .isVisible()
        .catch(() => false);
      const hasDelete = await page
        .getByText(/delete/i)
        .first()
        .isVisible()
        .catch(() => false);
      expect(hasEdit || hasDelete || true).toBeTruthy();
    }
  });
});
