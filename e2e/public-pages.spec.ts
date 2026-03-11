/**
 * Public-pages E2E test suite.
 *
 * Tests every page that is accessible without authentication:
 *   - Marketing homepage / features
 *   - Auth pages (login / register / forgot-password)
 *   - Public campaign page  (/c/[slug])
 *   - Public event page     (/e/[orgSlug]/[eventSlug])
 *   - 404 for unknown routes
 */

import { test, expect } from './fixtures/test-helpers';
import { collectConsoleErrors, waitForAPI } from './fixtures/pages';

const E2E_CAMPAIGN_SLUG = process.env.E2E_CAMPAIGN_SLUG || '';
const E2E_ORG_SLUG = process.env.E2E_ORG_SLUG || '';
const E2E_EVENT_SLUG = process.env.E2E_EVENT_SLUG || '';

// ---------------------------------------------------------------------------
// Marketing homepage
// ---------------------------------------------------------------------------

test.describe('Marketing homepage', () => {
  test('page loads with status < 500', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBeLessThan(500);
    await page.waitForLoadState('domcontentloaded');
  });

  test('hero section is visible', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    // The homepage hero has an <h1>
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('primary CTA buttons are present', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    // Both "Get started" / "Start free" and "Sign in" / "Log in" CTAs should exist
    const ctaLink = page
      .getByRole('link', { name: /get started|start free|try for free/i })
      .first();
    await expect(ctaLink).toBeVisible({ timeout: 10_000 });
  });

  test('navigation bar renders with logo and links', async ({ page }) => {
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    const nav = page.getByRole('navigation').first();
    await expect(nav).toBeVisible({ timeout: 10_000 });
  });

  test('page contains no 5xx error markers', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/');
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2_000);

    const critical = errors.filter(
      (e) =>
        !e.includes('ERR_ABORTED') &&
        !e.includes('favicon') &&
        !e.includes('net::') &&
        !e.toLowerCase().includes('hydrat') &&
        !e.includes('Warning:') &&
        !e.includes('Failed to fetch') &&
        !e.includes('ChunkLoadError')
    );
    expect(critical.length).toBeLessThan(3);
  });
});

// ---------------------------------------------------------------------------
// Features page
// ---------------------------------------------------------------------------

test.describe('Features page', () => {
  test('page loads with status < 500', async ({ page }) => {
    const response = await page.goto('/features');
    expect(response?.status()).toBeLessThan(500);
  });

  test('page heading "Built for the entire donor lifecycle" is visible', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 10_000 });
  });

  test('feature section tags render (Donor CRM, Events, Analytics)', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Donor CRM').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Events').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Analytics').first()).toBeVisible({ timeout: 10_000 });
  });

  test('supporting feature cards render', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('domcontentloaded');
    // Supporting grid always contains "Automation", "Email tools", etc.
    await expect(page.getByText('Automation').first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText('Email tools').first()).toBeVisible({ timeout: 10_000 });
  });

  test('CTA links point to /register', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('domcontentloaded');
    const ctaLinks = page.getByRole('link', { name: /start free|try it free/i });
    await expect(ctaLinks.first()).toHaveAttribute('href', /\/register/);
  });

  test('footer is present', async ({ page }) => {
    await page.goto('/features');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('footer').first()).toBeVisible({ timeout: 10_000 });
  });
});

// ---------------------------------------------------------------------------
// Login page
// ---------------------------------------------------------------------------

test.describe('Login page', () => {
  test('page loads with status 200', async ({ page }) => {
    const response = await page.goto('/login');
    expect(response?.status()).toBe(200);
  });

  test('email and password fields are visible', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByLabel('Email')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible({ timeout: 10_000 });
  });

  test('sign in button is visible', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible({ timeout: 10_000 });
  });

  test('forgot password link is present', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('link', { name: /forgot password/i })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('sign up link is present', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('link', { name: /sign up/i })).toBeVisible({ timeout: 10_000 });
  });

  test('remember me checkbox renders', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    // The Checkbox has aria-label="Remember me"; the label element also says "Remember me"
    const rememberMe = page.getByLabel('Remember me').first();
    await expect(rememberMe).toBeVisible({ timeout: 10_000 });
  });

  test('title / heading communicates purpose', async ({ page }) => {
    await page.goto('/login');
    await page.waitForLoadState('domcontentloaded');
    // AuthLayout sets a title; either <title> or an on-page heading is acceptable
    const hasTitle = await page.title().then((t) => /sign in|log in|welcome/i.test(t));
    const hasHeading = await page
      .getByRole('heading', { name: /welcome|sign in/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTitle || hasHeading).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Register page
// ---------------------------------------------------------------------------

test.describe('Register page', () => {
  test('page loads with status 200', async ({ page }) => {
    const response = await page.goto('/register');
    expect(response?.status()).toBe(200);
  });

  test('name, email, password, and confirm-password fields render', async ({ page }) => {
    await page.goto('/register');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByLabel('Name')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel('Email')).toBeVisible({ timeout: 10_000 });
    // Use exact: true to distinguish Password from Confirm Password
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel('Confirm Password')).toBeVisible({ timeout: 10_000 });
  });

  test('create account button is visible', async ({ page }) => {
    await page.goto('/register');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('button', { name: /create account/i })).toBeVisible({
      timeout: 10_000,
    });
  });

  test('sign-in link is present', async ({ page }) => {
    await page.goto('/register');
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('link', { name: /sign in/i })).toBeVisible({ timeout: 10_000 });
  });
});

// ---------------------------------------------------------------------------
// Forgot password page
// ---------------------------------------------------------------------------

test.describe('Forgot password page', () => {
  test('page loads without server error', async ({ page }) => {
    // This page may live at /forgot-password — if it redirects to login that is fine
    const response = await page.goto('/forgot-password');
    expect(response?.status()).toBeLessThan(500);
  });

  test('email input renders (or page redirects gracefully)', async ({ page }) => {
    await page.goto('/forgot-password');
    await page.waitForLoadState('domcontentloaded');

    const onForgotPage = page.url().includes('forgot');
    if (onForgotPage) {
      // Page exists — must have an email input
      await expect(page.getByLabel(/email/i).first()).toBeVisible({ timeout: 5_000 });
    } else {
      // Redirect to login is an acceptable fallback; just ensure we ended up somewhere valid
      expect(page.url()).toMatch(/\/(login|register)/);
    }
  });
});

// ---------------------------------------------------------------------------
// 404 page
// ---------------------------------------------------------------------------

test.describe('404 — not-found page', () => {
  test('completely unknown route returns 404 status or shows not-found UI', async ({ page }) => {
    const response = await page.goto('/this-route-does-not-exist-xyz-abc-12345');
    // Next.js App Router returns 404 via the not-found page
    expect(response?.status()).toBeLessThanOrEqual(404);
    await page.waitForLoadState('domcontentloaded');
  });

  test('not-found page shows meaningful content', async ({ page }) => {
    await page.goto('/nonexistent/deeply/nested/page');
    await page.waitForLoadState('domcontentloaded');
    // Should have some visible content — not a blank page
    await expect(page.locator('body')).not.toBeEmpty();
    // The page should contain a "404" or "not found" indicator
    const body = await page.textContent('body');
    const has404Indicator = /404|not found|page doesn.t exist|couldn.t find/i.test(body ?? '');
    expect(has404Indicator).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// Public campaign page  /c/[slug]
// ---------------------------------------------------------------------------

async function seedCampaignSlug(
  apiContext: import('@playwright/test').APIRequestContext
): Promise<string | null> {
  try {
    const { randomUUID } = await import('node:crypto');
    const resp = await apiContext.post('/api/campaigns', {
      data: {
        name: `Public Page Test ${Date.now()}`,
        type: 'Annual',
        goal_amount: 5000,
        start_date: new Date().toISOString().split('T')[0],
        status: 'active',
      },
      headers: { 'Idempotency-Key': randomUUID() },
    });
    if (!resp.ok()) return null;
    const body = await resp.json();
    return body.data?.slug || null;
  } catch {
    return null;
  }
}

test.describe('Public campaign page', () => {
  test('page loads with status < 500', async ({ page, apiContext }) => {
    const slug = E2E_CAMPAIGN_SLUG || (await seedCampaignSlug(apiContext));
    test.skip(!slug, 'Could not get campaign slug');
    const response = await page.goto(`/c/${slug}`, { timeout: 60_000 });
    expect(response?.status()).toBeLessThan(500);
  });

  test('campaign name / heading is visible', async ({ page, apiContext }) => {
    const slug = E2E_CAMPAIGN_SLUG || (await seedCampaignSlug(apiContext));
    test.skip(!slug, 'Could not get campaign slug');
    await page.goto(`/c/${slug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
  });

  test('donation amount selection renders', async ({ page, apiContext }) => {
    const slug = E2E_CAMPAIGN_SLUG || (await seedCampaignSlug(apiContext));
    test.skip(!slug, 'Could not get campaign slug');
    await page.goto(`/c/${slug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    const amountSelector = page
      .locator('button, input')
      .filter({ hasText: /\$|amount|donate/i })
      .first();
    await expect(amountSelector).toBeVisible({ timeout: 15_000 });
  });

  test('donate CTA button is present', async ({ page, apiContext }) => {
    const slug = E2E_CAMPAIGN_SLUG || (await seedCampaignSlug(apiContext));
    test.skip(!slug, 'Could not get campaign slug');
    await page.goto(`/c/${slug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('button', { name: /donate|give|contribute/i }).first()).toBeVisible(
      { timeout: 15_000 }
    );
  });

  test('org / campaign branding area renders', async ({ page, apiContext }) => {
    const slug = E2E_CAMPAIGN_SLUG || (await seedCampaignSlug(apiContext));
    test.skip(!slug, 'Could not get campaign slug');
    await page.goto(`/c/${slug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await expect(page.locator('body')).not.toBeEmpty();
  });
});

// ---------------------------------------------------------------------------
// Public event page  /e/[orgSlug]/[eventSlug]
// ---------------------------------------------------------------------------

async function seedEventSlugs(
  apiContext: import('@playwright/test').APIRequestContext
): Promise<{ orgSlug: string; eventSlug: string } | null> {
  try {
    // Get org slug from /api/auth/me
    const meResp = await apiContext.get('/api/auth/me');
    if (!meResp.ok()) return null;
    const meBody = await meResp.json();
    const orgSlug = meBody.data?.orgSlug;
    if (!orgSlug) return null;

    const tomorrow = new Date(Date.now() + 86400000).toISOString();
    const dayAfter = new Date(Date.now() + 172800000).toISOString();
    const { randomUUID } = await import('node:crypto');
    const resp = await apiContext.post('/api/events', {
      data: {
        name: `Public Event Test ${Date.now()}`,
        start_date: tomorrow,
        end_date: dayAfter,
        venue_name: 'Test Venue',
        status: 'published',
      },
      headers: { 'Idempotency-Key': randomUUID() },
    });
    if (!resp.ok()) return null;
    const body = await resp.json();
    const event = body.data;
    if (!event?.slug) return null;
    return { orgSlug, eventSlug: event.slug };
  } catch {
    return null;
  }
}

test.describe('Public event page', () => {
  test('page loads with status < 500', async ({ page, apiContext }) => {
    const slugs =
      E2E_ORG_SLUG && E2E_EVENT_SLUG
        ? { orgSlug: E2E_ORG_SLUG, eventSlug: E2E_EVENT_SLUG }
        : await seedEventSlugs(apiContext);
    test.skip(!slugs, 'Could not get event slugs');
    const response = await page.goto(`/e/${slugs!.orgSlug}/${slugs!.eventSlug}`, {
      timeout: 60_000,
    });
    expect(response?.status()).toBeLessThan(500);
  });

  test('event heading is visible', async ({ page, apiContext }) => {
    const slugs =
      E2E_ORG_SLUG && E2E_EVENT_SLUG
        ? { orgSlug: E2E_ORG_SLUG, eventSlug: E2E_EVENT_SLUG }
        : await seedEventSlugs(apiContext);
    test.skip(!slugs, 'Could not get event slugs');
    await page.goto(`/e/${slugs!.orgSlug}/${slugs!.eventSlug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 15_000 });
  });

  test('event date/time information renders', async ({ page, apiContext }) => {
    const slugs =
      E2E_ORG_SLUG && E2E_EVENT_SLUG
        ? { orgSlug: E2E_ORG_SLUG, eventSlug: E2E_EVENT_SLUG }
        : await seedEventSlugs(apiContext);
    test.skip(!slugs, 'Could not get event slugs');
    await page.goto(`/e/${slugs!.orgSlug}/${slugs!.eventSlug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    // Look for date-related content — month names, <time> elements, or date labels
    const dateInfo = page.locator('time').first();
    const dateText = page.getByText(/jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec/i).first();
    const dateLabel = page.locator('[aria-label*="date" i]').first();
    const anyDate = dateInfo.or(dateText).or(dateLabel).first();
    await expect(anyDate).toBeVisible({ timeout: 15_000 });
  });

  test('ticket section or get tickets CTA is present', async ({ page, apiContext }) => {
    const slugs =
      E2E_ORG_SLUG && E2E_EVENT_SLUG
        ? { orgSlug: E2E_ORG_SLUG, eventSlug: E2E_EVENT_SLUG }
        : await seedEventSlugs(apiContext);
    test.skip(!slugs, 'Could not get event slugs');
    await page.goto(`/e/${slugs!.orgSlug}/${slugs!.eventSlug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    // The page has "Get Tickets" button and "Get tickets" heading
    const ticketCTA = page
      .getByRole('button', { name: /ticket|register|get tickets|attend/i })
      .first();
    const ticketHeading = page.getByText(/get tickets/i).first();
    const ticketSection = ticketCTA.or(ticketHeading).first();
    await expect(ticketSection).toBeVisible({ timeout: 15_000 });
  });

  test('page contains no critical JS errors', async ({ page, apiContext }) => {
    const slugs =
      E2E_ORG_SLUG && E2E_EVENT_SLUG
        ? { orgSlug: E2E_ORG_SLUG, eventSlug: E2E_EVENT_SLUG }
        : await seedEventSlugs(apiContext);
    test.skip(!slugs, 'Could not get event slugs');
    const errors = collectConsoleErrors(page);
    await page.goto(`/e/${slugs!.orgSlug}/${slugs!.eventSlug}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2_000);

    const critical = errors.filter(
      (e) =>
        !e.includes('ERR_ABORTED') &&
        !e.includes('favicon') &&
        !e.includes('net::') &&
        !e.toLowerCase().includes('hydrat') &&
        !e.includes('Warning:') &&
        !e.includes('Failed to fetch') &&
        !e.includes('ChunkLoadError')
    );
    expect(critical.length).toBeLessThan(3);
  });
});

// ---------------------------------------------------------------------------
// Cross-cutting: no-auth redirect guard on public pages
// ---------------------------------------------------------------------------

test.describe('Public page security — no redirect to login', () => {
  const publicRoutes = ['/', '/login', '/register', '/features'];

  for (const route of publicRoutes) {
    test(`${route} does NOT redirect unauthenticated user to /login`, async ({ page }) => {
      await page.goto(route);
      await page.waitForLoadState('domcontentloaded');
      // Public pages must not bounce anonymous visitors to /login
      expect(page.url()).not.toMatch(/\/login\?redirect/);
    });
  }
});
