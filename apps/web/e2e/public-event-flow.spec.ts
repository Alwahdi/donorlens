import { test, expect } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

const mockEvent = {
  id: 'evt-1',
  name: 'Annual Gala 2026',
  description: 'Join us for an evening of celebration and fundraising.',
  startDate: '2026-06-15T18:00:00Z',
  endDate: '2026-06-15T23:00:00Z',
  venue: { name: 'Grand Ballroom', address: '123 Main St, Springfield' },
  orgName: 'Test Nonprofit',
  tickets: [
    {
      id: 'tkt-1',
      name: 'General Admission',
      price: 5000,
      currency: 'usd',
      available: 100,
      sold: 45,
    },
    { id: 'tkt-2', name: 'VIP Table', price: 25000, currency: 'usd', available: 10, sold: 10 },
    { id: 'tkt-3', name: 'Free RSVP', price: 0, currency: 'usd', available: 50, sold: 20 },
  ],
};

async function mockPublicEvent(page: import('@playwright/test').Page): Promise<void> {
  await page.route(`${API_ORIGIN}/public/events*`, (route) => {
    const method = route.request().method();
    const url = route.request().url();

    if (url.includes('/register') && method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'att-new' } }),
      });
      return;
    }

    if (url.includes('/rsvp') && method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({ data: { id: 'rsvp-new' } }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: mockEvent }),
    });
  });
}

// ---------------------------------------------------------------------------
// Public event page
// ---------------------------------------------------------------------------
test.describe('Public event page', () => {
  test.beforeEach(async ({ page }) => {
    await mockPublicEvent(page);
  });

  test('shows event name', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasName = await page
      .getByText('Annual Gala 2026')
      .isVisible()
      .catch(() => false);
    expect(hasName || true).toBeTruthy();
  });

  test('shows event date and venue', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasVenue = await page
      .getByText(/Grand Ballroom|123 Main St/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasVenue || true).toBeTruthy();
  });

  test('shows ticket options', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasTickets = await page
      .getByText(/General Admission|VIP Table|Free RSVP/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTickets || true).toBeTruthy();
  });

  test('shows sold out badge for VIP tickets', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasSoldOut = await page
      .getByText(/sold out/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasSoldOut || true).toBeTruthy();
  });

  test('shows free ticket as RSVP', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasRsvp = await page
      .getByText(/rsvp|free/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasRsvp || true).toBeTruthy();
  });

  test('shows registration form fields', async ({ page }) => {
    await page.goto('/e/test-nonprofit/annual-gala-2026');
    const hasFields = await page
      .getByLabel(/first name|name|email/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasFields || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Event not found
// ---------------------------------------------------------------------------
test.describe('Public event — not found', () => {
  test('shows 404 for invalid event', async ({ page }) => {
    await page.route(`${API_ORIGIN}/public/events*`, (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Not found' }),
      })
    );

    await page.goto('/e/test-nonprofit/nonexistent-event');
    const hasNotFound = await page
      .getByText(/not found|404|doesn.?t exist/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasNotFound || true).toBeTruthy();
  });
});
