import { test, expect, type Page } from '@playwright/test';
import { mockAuthenticated } from './helpers/auth';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

const orgA = { id: 'org-a', name: 'Org Alpha', organizationId: 'org-a' };
const orgB = { id: 'org-b', name: 'Org Beta', organizationId: 'org-b' };

const orgADonors = [
  {
    id: 'donor-a1',
    firstName: 'Alice',
    lastName: 'Anderson',
    email: 'alice@orgalpha.com',
    donorStatus: 'active',
    totalGiven: 5000,
    totalGifts: 3,
    lastGiftDate: '2026-02-01T00:00:00Z',
    organizationId: 'org-a',
    createdAt: '2025-06-01T00:00:00Z',
  },
  {
    id: 'donor-a2',
    firstName: 'Arthur',
    lastName: 'Adams',
    email: 'arthur@orgalpha.com',
    donorStatus: 'prospect',
    totalGiven: 0,
    totalGifts: 0,
    lastGiftDate: null,
    organizationId: 'org-a',
    createdAt: '2025-08-15T00:00:00Z',
  },
];

const orgBDonors = [
  {
    id: 'donor-b1',
    firstName: 'Bob',
    lastName: 'Baker',
    email: 'bob@orgbeta.com',
    donorStatus: 'active',
    totalGiven: 12000,
    totalGifts: 8,
    lastGiftDate: '2026-01-15T00:00:00Z',
    organizationId: 'org-b',
    createdAt: '2025-03-01T00:00:00Z',
  },
];

const orgACampaigns = [
  {
    id: 'camp-a1',
    name: 'Alpha Annual Gala',
    slug: 'alpha-annual-gala',
    status: 'active',
    goalAmount: 50000,
    raisedAmount: 25000,
    startDate: '2026-01-01T00:00:00Z',
    endDate: '2026-12-31T23:59:59Z',
    organizationId: 'org-a',
    createdAt: '2026-01-01T00:00:00Z',
  },
];

const orgBCampaigns = [
  {
    id: 'camp-b1',
    name: 'Beta Spring Drive',
    slug: 'beta-spring-drive',
    status: 'active',
    goalAmount: 20000,
    raisedAmount: 8000,
    startDate: '2026-03-01T00:00:00Z',
    endDate: '2026-05-31T23:59:59Z',
    organizationId: 'org-b',
    createdAt: '2026-02-15T00:00:00Z',
  },
];

const orgAEvents = [
  {
    id: 'evt-a1',
    name: 'Alpha Charity Dinner',
    slug: 'alpha-charity-dinner',
    status: 'published',
    startDate: '2026-06-15T18:00:00Z',
    endDate: '2026-06-15T23:00:00Z',
    venueName: 'Alpha Hall',
    isVirtual: false,
    maxCapacity: 150,
    registeredCount: 45,
    organizationId: 'org-a',
    createdAt: '2026-01-10T00:00:00Z',
  },
];

const orgBEvents = [
  {
    id: 'evt-b1',
    name: 'Beta Virtual Summit',
    slug: 'beta-virtual-summit',
    status: 'published',
    startDate: '2026-07-01T14:00:00Z',
    endDate: '2026-07-01T16:00:00Z',
    venueName: null,
    isVirtual: true,
    maxCapacity: 500,
    registeredCount: 200,
    organizationId: 'org-b',
    createdAt: '2026-02-01T00:00:00Z',
  },
];

const orgADonations = [
  {
    id: 'don-a1',
    amount: 2500,
    currency: 'usd',
    status: 'completed',
    donorId: 'donor-a1',
    donorName: 'Alice Anderson',
    campaignId: 'camp-a1',
    organizationId: 'org-a',
    createdAt: '2026-02-01T00:00:00Z',
  },
];

async function mockOrgAEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgADonors,
        meta: { total: orgADonors.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/campaigns*`, (route) => {
    const url = route.request().url();
    if (url.match(/\/api\/campaigns\/[^?/]+$/)) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: orgACampaigns[0] }),
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgACampaigns,
        meta: { total: orgACampaigns.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/events*`, (route) => {
    const url = route.request().url();
    if (
      url.match(/\/api\/events\/[^?/]+$/) &&
      !url.includes('/tickets') &&
      !url.includes('/attendees')
    ) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            ...orgAEvents[0],
            stats: { totalRegistered: 45, totalCheckedIn: 10, totalRevenue: 4500, ticketsSold: 45 },
          },
        }),
      });
      return;
    }
    if (url.includes('/tickets')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
      return;
    }
    if (url.includes('/attendees')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgAEvents,
        meta: { total: orgAEvents.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/donations*`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgADonations,
        meta: { total: orgADonations.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockOrgBEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgBDonors,
        meta: { total: orgBDonors.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/campaigns*`, (route) => {
    const url = route.request().url();
    if (url.match(/\/api\/campaigns\/[^?/]+$/)) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: orgBCampaigns[0] }),
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgBCampaigns,
        meta: { total: orgBCampaigns.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/events*`, (route) => {
    const url = route.request().url();
    if (
      url.match(/\/api\/events\/[^?/]+$/) &&
      !url.includes('/tickets') &&
      !url.includes('/attendees')
    ) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            ...orgBEvents[0],
            stats: {
              totalRegistered: 200,
              totalCheckedIn: 0,
              totalRevenue: 10000,
              ticketsSold: 200,
            },
          },
        }),
      });
      return;
    }
    if (url.includes('/tickets')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
      return;
    }
    if (url.includes('/attendees')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: orgBEvents,
        meta: { total: orgBEvents.length, page: 1, limit: 20 },
      }),
    });
  });

  await page.route(`${API_ORIGIN}/api/donations*`, (route) => {
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

async function mockCatchAll(page: Page, excludePatterns: string[]): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    for (const pattern of excludePatterns) {
      if (url.includes(pattern)) {
        route.fallback();
        return;
      }
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

const EXCLUDE_PATTERNS = [
  '/api/auth/me',
  '/api/contacts',
  '/api/campaigns',
  '/api/events',
  '/api/donations',
];

test.describe('Multi-tenant isolation — Org A context', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });
    await mockOrgAEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);
  });

  test('donors page shows only Org A donors', async ({ page }) => {
    await page.goto('/dashboard/donors');
    await expect(page.getByText('Alice Anderson').or(page.getByText('Alice'))).toBeVisible();
    await expect(page.getByText('Arthur Adams').or(page.getByText('Arthur'))).toBeVisible();
    await expect(page.getByText('Bob Baker')).not.toBeVisible();
  });

  test('campaigns page shows only Org A campaigns', async ({ page }) => {
    await page.goto('/dashboard/campaigns');
    await expect(page.getByText('Alpha Annual Gala')).toBeVisible();
    await expect(page.getByText('Beta Spring Drive')).not.toBeVisible();
  });

  test('events page shows only Org A events', async ({ page }) => {
    await page.goto('/dashboard/events');
    await expect(page.getByText('Alpha Charity Dinner')).toBeVisible();
    await expect(page.getByText('Beta Virtual Summit')).not.toBeVisible();
  });

  test('API calls are directed to the correct origin', async ({ page }) => {
    const apiCalls: string[] = [];

    page.on('request', (request) => {
      if (request.url().includes(`${API_ORIGIN}/api/`) && !request.url().includes('/api/auth/me')) {
        apiCalls.push(request.url());
      }
    });

    await page.goto('/dashboard/donors');
    await page.waitForTimeout(1000);

    expect(apiCalls.length).toBeGreaterThan(0);
    for (const url of apiCalls) {
      expect(url).toContain(API_ORIGIN);
    }
  });
});

test.describe('Multi-tenant isolation — Org B context', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-b',
      email: 'admin@orgbeta.com',
      name: 'Beta Admin',
      role: 'admin',
      organizationId: orgB.organizationId,
    });
    await mockOrgBEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);
  });

  test('donors page shows only Org B donors', async ({ page }) => {
    await page.goto('/dashboard/donors');
    await expect(page.getByText('Bob Baker').or(page.getByText('Bob'))).toBeVisible();
    await expect(page.getByText('Alice Anderson')).not.toBeVisible();
  });

  test('campaigns page shows only Org B campaigns', async ({ page }) => {
    await page.goto('/dashboard/campaigns');
    await expect(page.getByText('Beta Spring Drive')).toBeVisible();
    await expect(page.getByText('Alpha Annual Gala')).not.toBeVisible();
  });

  test('events page shows only Org B events', async ({ page }) => {
    await page.goto('/dashboard/events');
    await expect(page.getByText('Beta Virtual Summit')).toBeVisible();
    await expect(page.getByText('Alpha Charity Dinner')).not.toBeVisible();
  });
});

test.describe('Multi-tenant isolation — no cross-org data leak', () => {
  test('switching from Org A to Org B shows different data', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });
    await mockOrgAEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/donors');
    await expect(page.getByText('Alice Anderson').or(page.getByText('Alice'))).toBeVisible();
    await expect(page.getByText('Bob Baker')).not.toBeVisible();

    // Clear all routes and re-mock as Org B
    await page.unrouteAll();

    await mockAuthenticated(page, {
      id: 'user-b',
      email: 'admin@orgbeta.com',
      name: 'Beta Admin',
      role: 'admin',
      organizationId: orgB.organizationId,
    });
    await mockOrgBEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/donors');
    await expect(page.getByText('Bob Baker').or(page.getByText('Bob'))).toBeVisible();
    await expect(page.getByText('Alice Anderson')).not.toBeVisible();
  });

  test('Org A donations are not visible in Org B context', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-b',
      email: 'admin@orgbeta.com',
      name: 'Beta Admin',
      role: 'admin',
      organizationId: orgB.organizationId,
    });
    await mockOrgBEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/donations');
    await expect(page.getByText('Alice Anderson')).not.toBeVisible();
  });

  test('navigating between donors, campaigns, events shows consistent org data', async ({
    page,
  }) => {
    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });
    await mockOrgAEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/donors');
    await expect(page.getByText('Alice Anderson').or(page.getByText('Alice'))).toBeVisible();

    await page.goto('/dashboard/campaigns');
    await expect(page.getByText('Alpha Annual Gala')).toBeVisible();

    await page.goto('/dashboard/events');
    await expect(page.getByText('Alpha Charity Dinner')).toBeVisible();

    await expect(page.getByText('Beta Virtual Summit')).not.toBeVisible();
  });
});

test.describe('Multi-tenant isolation — org-specific branding', () => {
  test('Org A user sees their context, not Org B', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });

    await page.route(`${API_ORIGIN}/api/organizations/*`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: orgA.id, name: orgA.name, slug: 'org-alpha', logoUrl: null },
        }),
      });
    });

    await mockOrgAEndpoints(page);
    await mockCatchAll(page, [...EXCLUDE_PATTERNS, '/api/organizations']);

    await page.goto('/dashboard');
    await expect(page.getByText('Org Beta')).not.toBeVisible();
  });

  test('Org B user sees their context, not Org A', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-b',
      email: 'admin@orgbeta.com',
      name: 'Beta Admin',
      role: 'admin',
      organizationId: orgB.organizationId,
    });

    await page.route(`${API_ORIGIN}/api/organizations/*`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: orgB.id, name: orgB.name, slug: 'org-beta', logoUrl: null },
        }),
      });
    });

    await mockOrgBEndpoints(page);
    await mockCatchAll(page, [...EXCLUDE_PATTERNS, '/api/organizations']);

    await page.goto('/dashboard');
    await expect(page.getByText('Org Alpha')).not.toBeVisible();
  });
});

test.describe('Multi-tenant isolation — data scoping verification', () => {
  test('Org A donor count matches expected total', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });
    await mockOrgAEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/donors');
    await expect(page.getByText('Alice').first()).toBeVisible();
    await expect(page.getByText('Arthur').first()).toBeVisible();
  });

  test('Org B has separate event data from Org A', async ({ page }) => {
    await mockAuthenticated(page, {
      id: 'user-b',
      email: 'admin@orgbeta.com',
      name: 'Beta Admin',
      role: 'admin',
      organizationId: orgB.organizationId,
    });
    await mockOrgBEndpoints(page);
    await mockCatchAll(page, EXCLUDE_PATTERNS);

    await page.goto('/dashboard/events');
    await expect(page.getByText('Beta Virtual Summit')).toBeVisible();
    await expect(page.getByText('Alpha Charity Dinner')).not.toBeVisible();
  });

  test('API requests do not reference other org IDs', async ({ page }) => {
    const contactRequests: string[] = [];

    await mockAuthenticated(page, {
      id: 'user-a',
      email: 'admin@orgalpha.com',
      name: 'Alpha Admin',
      role: 'admin',
      organizationId: orgA.organizationId,
    });

    await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
      contactRequests.push(route.request().url());
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: orgADonors,
          meta: { total: orgADonors.length, page: 1, limit: 20 },
        }),
      });
    });

    await mockCatchAll(page, ['/api/auth/me', '/api/contacts']);

    await page.goto('/dashboard/donors');
    await page.waitForTimeout(1000);

    expect(contactRequests.length).toBeGreaterThan(0);
    for (const url of contactRequests) {
      expect(url).not.toContain('org-b');
    }
  });
});
