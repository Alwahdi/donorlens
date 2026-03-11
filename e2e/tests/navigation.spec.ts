import { test, expect } from '../helpers/fixtures';
import { collectConsoleErrors } from '../fixtures/pages';

// -- Sidebar navigation -------------------------------------------------------

test.describe('Sidebar navigation', () => {
  test.beforeEach(async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
  });

  test('sidebar renders with DonorLens branding', async ({ authenticatedPage: page }) => {
    const sidebar = page.locator('aside[aria-label="Main navigation sidebar"]');
    await expect(sidebar).toBeVisible({ timeout: 10_000 });
    await expect(sidebar.getByText('DonorLens')).toBeVisible();
  });

  test('navigates to Dashboard via sidebar link', async ({ authenticatedPage: page }) => {
    await page.getByRole('link', { name: 'Dashboard' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('navigates to All Donors via sidebar', async ({ authenticatedPage: page }) => {
    // Donors is inside a collapsible group -- expand it
    const donorsGroup = page
      .locator('button')
      .filter({ hasText: /^Donors$/ })
      .first();
    await donorsGroup.click();
    await page.waitForTimeout(200);

    await page.getByRole('link', { name: 'All Donors' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/donors/);
  });

  test('navigates to Donations via sidebar', async ({ authenticatedPage: page }) => {
    // Fundraising group
    const fundraisingGroup = page
      .locator('button')
      .filter({ hasText: /^Fundraising$/ })
      .first();
    await fundraisingGroup.click();
    await page.waitForTimeout(200);

    await page.getByRole('link', { name: 'Donations' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/donations/);
  });

  test('navigates to Campaigns via sidebar', async ({ authenticatedPage: page }) => {
    const fundraisingGroup = page
      .locator('button')
      .filter({ hasText: /^Fundraising$/ })
      .first();
    await fundraisingGroup.click();
    await page.waitForTimeout(200);

    await page.getByRole('link', { name: 'Campaigns' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/campaigns/);
  });

  test('navigates to Events via sidebar', async ({ authenticatedPage: page }) => {
    // Engage group
    const engageGroup = page
      .locator('button')
      .filter({ hasText: /^Engage$/ })
      .first();
    await engageGroup.click();
    await page.waitForTimeout(200);

    await page.getByRole('link', { name: 'Events' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/events/);
  });

  test('navigates to Communications via sidebar', async ({ authenticatedPage: page }) => {
    const engageGroup = page
      .locator('button')
      .filter({ hasText: /^Engage$/ })
      .first();
    await engageGroup.click();
    await page.waitForTimeout(200);

    await page.getByRole('link', { name: 'Communications' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/communications/);
  });

  test('navigates to Reports via sidebar', async ({ authenticatedPage: page }) => {
    await page.getByRole('link', { name: 'Reports' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/reports/);
  });

  test('navigates to Settings via sidebar', async ({ authenticatedPage: page }) => {
    await page.getByRole('link', { name: 'Settings' }).click();
    await page.waitForLoadState('domcontentloaded');
    await expect(page).toHaveURL(/\/dashboard\/settings/);
  });

  test('active nav item is highlighted with aria-current', async ({ authenticatedPage: page }) => {
    const dashboardLink = page.getByRole('link', { name: 'Dashboard' });
    await expect(dashboardLink).toHaveAttribute('aria-current', 'page');
  });
});

// -- Sidebar collapse/expand --------------------------------------------------

test.describe('Sidebar collapse/expand', () => {
  test('sidebar collapse button toggles width', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const sidebar = page.locator('aside[aria-label="Main navigation sidebar"]');
    await expect(sidebar).toBeVisible({ timeout: 10_000 });

    // Sidebar should start expanded (220px)
    const initialWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(initialWidth).toBeGreaterThan(100);

    // Click the collapse button
    const collapseBtn = page.getByRole('button', {
      name: /collapse sidebar/i,
    });
    await collapseBtn.click();
    await page.waitForTimeout(300);

    // Sidebar should now be collapsed (52px)
    const collapsedWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(collapsedWidth).toBeLessThan(100);

    // Click the expand button
    const expandBtn = page.getByRole('button', {
      name: /expand sidebar/i,
    });
    await expandBtn.click();
    await page.waitForTimeout(300);

    // Sidebar should be expanded again
    const expandedWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(expandedWidth).toBeGreaterThan(100);
  });

  test('keyboard shortcut "[" toggles sidebar', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const sidebar = page.locator('aside[aria-label="Main navigation sidebar"]');
    await expect(sidebar).toBeVisible({ timeout: 10_000 });

    const initialWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(initialWidth).toBeGreaterThan(100);

    // Press "[" to toggle
    await page.keyboard.press('[');
    await page.waitForTimeout(300);

    const collapsedWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(collapsedWidth).toBeLessThan(100);

    // Press again to expand
    await page.keyboard.press('[');
    await page.waitForTimeout(300);

    const expandedWidth = await sidebar.evaluate((el) => el.offsetWidth);
    expect(expandedWidth).toBeGreaterThan(100);
  });
});

// -- Command Palette ----------------------------------------------------------

test.describe('Command palette', () => {
  test('Cmd+K opens the command palette', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Press Cmd+K (Meta+K on Mac, Control+K on Linux/Windows)
    await page.keyboard.press('Control+k');
    await page.waitForTimeout(300);

    // Command palette dialog should be visible
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    // Should contain a search input (cmdk renders an input)
    const cmdkInput = page
      .locator('[cmdk-input]')
      .or(page.locator('input[placeholder*="search" i], input[placeholder*="type" i]'));
    await expect(cmdkInput.first()).toBeVisible();
  });

  test('command palette closes on Escape', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);

    await expect(dialog).not.toBeVisible();
  });

  test('command palette shows navigation actions', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await page.keyboard.press('Control+k');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5_000 });

    // Should show navigation or quick action items
    const items = page.locator('[cmdk-item]');
    const count = await items.count();
    expect(count).toBeGreaterThan(0);
  });
});

// -- Collapsible nav groups ---------------------------------------------------

test.describe('Collapsible navigation groups', () => {
  test('group toggle expands and collapses child links', async ({ authenticatedPage: page }) => {
    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const sidebar = page.locator('aside[aria-label="Main navigation sidebar"]');
    await expect(sidebar).toBeVisible({ timeout: 10_000 });

    // The "Engage" group button has aria-expanded
    const engageGroup = sidebar
      .locator('button')
      .filter({ hasText: /^Engage$/ })
      .first();
    await expect(engageGroup).toBeVisible();

    // Get current expanded state
    const wasExpanded = (await engageGroup.getAttribute('aria-expanded')) === 'true';

    if (wasExpanded) {
      // Events link should be visible
      await expect(sidebar.getByRole('link', { name: 'Events' })).toBeVisible();

      // Collapse it
      await engageGroup.click();
      await page.waitForTimeout(200);

      // Events link should be hidden
      await expect(sidebar.getByRole('link', { name: 'Events' })).not.toBeVisible();
    } else {
      // Expand it
      await engageGroup.click();
      await page.waitForTimeout(200);

      // Events link should be visible
      await expect(sidebar.getByRole('link', { name: 'Events' })).toBeVisible();
    }
  });
});

// -- No console errors --------------------------------------------------------

test.describe('Navigation console errors', () => {
  test('no console errors when navigating across pages', async ({ authenticatedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/dashboard', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Navigate to several pages
    await page.goto('/dashboard/donors', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await page.goto('/dashboard/donations', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await page.goto('/dashboard/campaigns', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await page.goto('/dashboard/events', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const realErrors = errors.filter(
      (e) =>
        !e.includes('Warning:') &&
        !e.includes('hydrat') &&
        !e.includes('favicon') &&
        !e.includes('net::') &&
        !e.includes('ResizeObserver') &&
        !e.includes('websocket') &&
        !e.toLowerCase().includes('failed to load resource')
    );

    expect(realErrors).toHaveLength(0);
  });
});
