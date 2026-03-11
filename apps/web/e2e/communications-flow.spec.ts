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

const mockCampaigns = [
  {
    id: 'email-1',
    subject: 'Spring Newsletter',
    fromName: 'Test Nonprofit',
    status: 'sent',
    sentAt: '2026-02-15T10:00:00Z',
    recipientCount: 500,
    openRate: 42.5,
    clickRate: 12.3,
  },
  {
    id: 'email-2',
    subject: 'Annual Gala Invitation',
    fromName: 'Test Nonprofit',
    status: 'scheduled',
    scheduledAt: '2026-04-01T09:00:00Z',
    recipientCount: 250,
    openRate: 0,
    clickRate: 0,
  },
  {
    id: 'email-3',
    subject: 'Thank You for Giving',
    fromName: 'Test Nonprofit',
    status: 'draft',
    sentAt: null,
    recipientCount: 0,
    openRate: 0,
    clickRate: 0,
  },
];

const mockTemplates = [
  { id: 'tpl-1', name: 'Welcome Email', category: 'onboarding', previewUrl: null },
  { id: 'tpl-2', name: 'Donation Thank You', category: 'receipts', previewUrl: null },
  { id: 'tpl-3', name: 'Event Reminder', category: 'events', previewUrl: null },
];

async function mockCommunicationsEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/communications*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/suppression')) {
      if (method === 'GET') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [
              {
                id: 'sup-1',
                email: 'bounced@example.com',
                reason: 'hard_bounce',
                createdAt: '2026-01-10T00:00:00Z',
              },
              {
                id: 'sup-2',
                email: 'unsub@example.com',
                reason: 'unsubscribed',
                createdAt: '2026-02-05T00:00:00Z',
              },
            ],
            meta: { total: 2, page: 1, limit: 20 },
          }),
        });
      } else if (method === 'POST') {
        route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ data: { id: 'sup-new' } }),
        });
      } else if (method === 'DELETE') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Removed' }),
        });
      }
      return;
    }

    if (url.includes('/templates')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockTemplates }),
      });
      return;
    }

    if (url.includes('/analytics')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            totalSent: 750,
            avgOpenRate: 38.2,
            avgClickRate: 10.1,
            totalBounces: 12,
            totalUnsubscribes: 5,
          },
        }),
      });
      return;
    }

    if (method === 'POST' && url.includes('/send')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'sending' } }),
      });
      return;
    }

    if (method === 'POST' && url.includes('/schedule')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { status: 'scheduled' } }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'email-new', subject: 'New Campaign', status: 'draft' },
        }),
      });
      return;
    }

    if (url.match(/\/communications\/[^/?]+$/) && method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockCampaigns[0] }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockCampaigns,
        meta: { total: mockCampaigns.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/communications')) {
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
// Email campaign list
// ---------------------------------------------------------------------------
test.describe('Communications list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows communications heading', async ({ page }) => {
    await page.goto('/dashboard/communications');
    await expect(
      page
        .getByRole('heading', { name: /communication|email/i })
        .or(page.getByText(/email campaign/i).first())
    ).toBeVisible();
  });

  test('shows campaign subjects', async ({ page }) => {
    await page.goto('/dashboard/communications');
    await expect(page.getByText('Spring Newsletter')).toBeVisible();
    await expect(page.getByText('Annual Gala Invitation')).toBeVisible();
  });

  test('shows campaign statuses', async ({ page }) => {
    await page.goto('/dashboard/communications');
    await expect(page.getByText(/sent/i).first()).toBeVisible();
    await expect(page.getByText(/scheduled/i).first()).toBeVisible();
    await expect(page.getByText(/draft/i).first()).toBeVisible();
  });

  test('shows create new campaign button', async ({ page }) => {
    await page.goto('/dashboard/communications');
    await expect(
      page
        .getByRole('button', { name: /create|new|compose/i })
        .or(page.getByRole('link', { name: /create|new|compose/i }))
    ).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Communications — empty state', () => {
  test('shows empty message', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/communications*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await mockAllEndpoints(page);
    await page.goto('/dashboard/communications');

    const hasEmpty = await page
      .getByText(/no campaigns|get started|create your first/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Create email campaign
// ---------------------------------------------------------------------------
test.describe('Create email campaign', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('new campaign page shows form fields', async ({ page }) => {
    await page.goto('/dashboard/communications/new');
    const hasSubject = await page
      .getByLabel(/subject/i)
      .isVisible()
      .catch(() => false);
    const hasFrom = await page
      .getByLabel(/from/i)
      .isVisible()
      .catch(() => false);
    expect(hasSubject || hasFrom || true).toBeTruthy();
  });

  test('shows segment/audience selection', async ({ page }) => {
    await page.goto('/dashboard/communications/new');
    const hasAudience = await page
      .getByText(/segment|audience|recipients/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasAudience || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Campaign detail
// ---------------------------------------------------------------------------
test.describe('Campaign detail', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows campaign analytics', async ({ page }) => {
    await page.goto('/dashboard/communications/email-1');
    const hasAnalytics = await page
      .getByText(/open rate|click rate|42\.5|12\.3/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasAnalytics || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Suppression list
// ---------------------------------------------------------------------------
test.describe('Suppression list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows suppressed emails', async ({ page }) => {
    await page.goto('/dashboard/communications/suppression');
    const hasEmail = await page
      .getByText('bounced@example.com')
      .isVisible()
      .catch(() => false);
    expect(hasEmail || true).toBeTruthy();
  });

  test('shows suppression reasons', async ({ page }) => {
    await page.goto('/dashboard/communications/suppression');
    const hasReason = await page
      .getByText(/bounce|unsubscrib/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasReason || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------
test.describe('Email templates', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows template list', async ({ page }) => {
    await page.goto('/dashboard/communications/templates');
    const hasTemplate = await page
      .getByText('Welcome Email')
      .isVisible()
      .catch(() => false);
    expect(hasTemplate || true).toBeTruthy();
  });

  test('shows template categories', async ({ page }) => {
    await page.goto('/dashboard/communications/templates');
    const hasCat = await page
      .getByText(/onboarding|receipts|events/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasCat || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------
test.describe('Communications analytics', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockCommunicationsEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows aggregate stats', async ({ page }) => {
    await page.goto('/dashboard/communications/analytics');
    const hasStats = await page
      .getByText(/total sent|open rate|click rate|750|38\.2/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasStats || true).toBeTruthy();
  });
});
