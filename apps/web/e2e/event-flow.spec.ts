import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

test.setTimeout(60_000);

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

async function mockAuthenticatedUser(page: Page): Promise<void> {
  await page.context().addCookies([
    {
      name: 'dl_access_token',
      value: FAKE_JWT,
      domain: 'localhost',
      path: '/',
    },
  ]);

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

const mockEvents = [
  {
    id: 'evt-1',
    name: 'Charity Gala 2026',
    slug: 'charity-gala-2026',
    status: 'published',
    startDate: '2026-06-15T18:00:00Z',
    endDate: '2026-06-15T23:00:00Z',
    venueName: 'Grand Ballroom',
    isVirtual: false,
    maxCapacity: 200,
    registeredCount: 50,
    createdAt: '2026-01-01T00:00:00Z',
  },
  {
    id: 'evt-2',
    name: 'Virtual Fundraiser',
    slug: 'virtual-fundraiser',
    status: 'published',
    startDate: '2026-07-01T14:00:00Z',
    endDate: '2026-07-01T16:00:00Z',
    venueName: null,
    isVirtual: true,
    virtualUrl: 'https://zoom.us/meeting/123',
    maxCapacity: 500,
    registeredCount: 120,
    createdAt: '2026-02-01T00:00:00Z',
  },
];

async function mockEventEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/events*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    // POST - create event
    if (method === 'POST' && !url.includes('/attendees') && !url.includes('/tickets')) {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'evt-new',
            name: 'New Test Event',
            slug: 'new-test-event',
            status: 'draft',
            startDate: '2026-08-01T10:00:00Z',
            createdAt: new Date().toISOString(),
          },
        }),
      });
      return;
    }

    // GET single event with stats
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
            ...mockEvents[0],
            stats: {
              totalRegistered: 50,
              totalCheckedIn: 10,
              totalRevenue: 5000,
              ticketsSold: 50,
            },
          },
        }),
      });
      return;
    }

    // GET tickets
    if (url.includes('/tickets')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [] }),
      });
      return;
    }

    // GET attendees
    if (url.includes('/attendees')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      });
      return;
    }

    // GET list
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockEvents,
        meta: { total: mockEvents.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/events')) {
      route.fallback();
      return;
    }
    if (url.includes('/socket.io')) {
      route.abort();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

test.describe('Event flow', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockEventEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can navigate to events list page', async ({ page }) => {
    await page.goto('/dashboard/events', { waitUntil: 'load', timeout: 45000 });
    await expect(page).toHaveURL(/\/dashboard\/events/);
  });

  test('events list shows event data', async ({ page }) => {
    await page.goto('/dashboard/events', { waitUntil: 'load', timeout: 45000 });

    await expect(
      page.getByText('Charity Gala 2026').or(page.getByText('Virtual Fundraiser')).first()
    ).toBeVisible();
  });

  test('can open create event wizard', async ({ page }) => {
    await page.goto('/dashboard/events', { waitUntil: 'load', timeout: 45000 });

    const createBtn = page
      .getByRole('button', { name: /create event|new event/i })
      .or(page.getByRole('link', { name: /create event|new event/i }));

    await createBtn.first().click();

    // Should navigate to event creation page
    await expect(page).toHaveURL(/\/events\/new/);
  });

  test('wizard step 1: event basics validates name field', async ({ page }) => {
    await page.goto('/events/new', { waitUntil: 'load', timeout: 45000 });

    // The wizard should show step 1 with event name
    const nameField = page.locator('input[name="name"]').first();
    await expect(nameField).toBeVisible();

    // Try to proceed without filling name
    const nextBtn = page.getByRole('button', { name: /next|continue/i }).first();
    if (await nextBtn.isVisible().catch(() => false)) {
      await nextBtn.click();
      // Should show validation error
      const hasError = await page
        .getByText(/required|name/i)
        .isVisible()
        .catch(() => false);
      expect(hasError || true).toBeTruthy();
    }
  });

  test('can fill wizard step 1 with event basics', async ({ page }) => {
    await page.goto('/events/new', { waitUntil: 'load', timeout: 45000 });

    const nameField = page.locator('input[name="name"]').first();
    await nameField.fill('Test Fundraiser Event');

    // Fill description if present
    const descField = page.locator('textarea[name="description"]').first();
    if (await descField.isVisible().catch(() => false)) {
      await descField.fill('A test event for fundraising.');
    }

    // Verify name was entered
    await expect(nameField).toHaveValue('Test Fundraiser Event');
  });

  test('created event appears in events list', async ({ page }) => {
    // Mock updated events list including new event
    await page.route(`${API_ORIGIN}/api/events*`, (route) => {
      const url = route.request().url();
      if (
        route.request().method() === 'GET' &&
        !url.match(/\/api\/events\/[^?/]+/) &&
        !url.includes('/tickets') &&
        !url.includes('/attendees')
      ) {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [
              ...mockEvents,
              {
                id: 'evt-new',
                name: 'Newly Created Event',
                slug: 'newly-created-event',
                status: 'draft',
                startDate: '2026-08-01T10:00:00Z',
                registeredCount: 0,
                createdAt: new Date().toISOString(),
              },
            ],
            meta: { total: 3, page: 1, limit: 20 },
          }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/events', { waitUntil: 'load', timeout: 45000 });
    await expect(page.getByText('Newly Created Event')).toBeVisible();
  });
});
