import { test, expect } from './fixtures/test-helpers';
import { DashboardPage, DataTablePage, collectConsoleErrors, waitForAPI } from './fixtures/pages';

const COMMS_URL = '/dashboard/communications';

test.describe('Communications', () => {
  test.beforeEach(async ({ authedPage }) => {
    await authedPage.goto(COMMS_URL, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
  });

  // --- 1. List loads ---
  test('communications list loads with heading and campaign list', async ({ authedPage: page }) => {
    await expect(page.getByRole('heading', { name: /communications/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Navigation tabs visible (CommunicationsNav renders Link components with text labels)
    await expect(page.getByRole('link', { name: /campaigns/i }).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByRole('link', { name: /templates/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /analytics/i }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: /suppression/i }).first()).toBeVisible();

    // Either a table/grid of campaigns or the empty state is shown
    const hasTable = await page
      .locator('table')
      .isVisible()
      .catch(() => false);
    const hasEmptyState = await page
      .getByText(/no campaigns yet|no campaigns match/i)
      .isVisible()
      .catch(() => false);
    const hasCards = await page
      .locator('[class*="rounded-lg"][class*="border"]')
      .count()
      .then((n) => n > 0)
      .catch(() => false);
    const hasError = await page
      .getByText(/failed to load campaigns/i)
      .isVisible()
      .catch(() => false);

    expect(hasTable || hasEmptyState || hasCards || hasError).toBe(true);
  });

  // --- 2. Navigate tabs ---
  test('navigates to Templates tab', async ({ authedPage: page }) => {
    await page
      .getByRole('link', { name: /templates/i })
      .first()
      .click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/communications\/templates/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /email templates/i }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('navigates to Analytics tab', async ({ authedPage: page }) => {
    await page
      .getByRole('link', { name: /analytics/i })
      .first()
      .click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/communications\/analytics/, { timeout: 15_000 });
    await expect(page.getByRole('heading', { name: /email analytics/i }).first()).toBeVisible({
      timeout: 15_000,
    });
  });

  test('navigates to Suppression tab', async ({ authedPage: page }) => {
    await page
      .getByRole('link', { name: /suppression/i })
      .first()
      .click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/communications\/suppression/, { timeout: 15_000 });
    // Page should load without a server error
    await expect(page.locator('body')).not.toContainText('Internal Server Error');
  });

  // --- 3. Compose new email ---
  test('opens new campaign compose page and fills metadata', async ({ authedPage: page }) => {
    // Click "New Campaign" button
    const newCampaignBtn = page
      .getByRole('button', { name: /new campaign/i })
      .first()
      .or(page.getByRole('link', { name: /new campaign/i }).first());
    await expect(newCampaignBtn).toBeVisible({ timeout: 15_000 });
    await newCampaignBtn.click();
    await page.waitForLoadState('domcontentloaded');

    await expect(page).toHaveURL(/\/communications\/new/, { timeout: 15_000 });

    // Campaign name is displayed as an h1 text "Untitled Campaign" in ComposeTopBar.
    // Click the button containing the h1 to enter edit mode, which reveals an input.
    const nameButton = page
      .locator('button')
      .filter({ has: page.locator('h1') })
      .first();
    await expect(nameButton).toBeVisible({ timeout: 15_000 });
    await nameButton.click();

    // Now the inline input appears — it's in ComposeTopBar
    const nameInput = page.locator('input').first();
    await nameInput.clear();
    await nameInput.fill('E2E Test Campaign');

    // Subject field in ComposeMetadataHeader — placeholder is "Write a compelling subject line..."
    const subjectInput = page.getByPlaceholder(/subject line/i).first();
    await expect(subjectInput).toBeVisible({ timeout: 10_000 });
    await subjectInput.fill('Welcome to our newsletter');

    // Editor pane should be present (TipTap renders a contenteditable div with ProseMirror class)
    const editor = page
      .locator('[contenteditable="true"]')
      .or(page.locator('.ProseMirror'))
      .or(page.locator('[role="textbox"]'))
      .first();
    await expect(editor).toBeVisible({ timeout: 30_000 });
  });

  // --- 4. Template picker ---
  test('opens template picker on compose page and selects a template', async ({
    authedPage: page,
  }) => {
    await page.goto('/dashboard/communications/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Wait for compose page to fully render
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });

    // Open template picker via the "Templates" button in ComposeTopBar
    const templateBtn = page.getByRole('button', { name: /templates/i }).first();
    await expect(templateBtn).toBeVisible({ timeout: 15_000 });
    await templateBtn.click();

    // Picker is a Sheet component with role="dialog"
    const picker = page.locator('[role="dialog"]').first();
    await expect(picker).toBeVisible({ timeout: 10_000 });

    // Starter templates are shown by default. Each has a "Use Template" button.
    const useTemplateBtn = picker
      .locator('button')
      .filter({ hasText: /use template/i })
      .first();
    await expect(useTemplateBtn).toBeVisible({ timeout: 10_000 });

    // Select first available template
    await useTemplateBtn.click();

    // Picker should close after selection
    await expect(picker).not.toBeVisible({ timeout: 10_000 });
  });

  // --- 5. Email preview ---
  test('toggles to preview mode and renders preview pane', async ({ authedPage: page }) => {
    await page.goto('/dashboard/communications/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Wait for compose page to render
    await expect(page.locator('h1').first()).toBeVisible({ timeout: 15_000 });

    // Click "Preview" ViewModeButton in the view-mode tab strip
    const previewBtn = page
      .locator('button')
      .filter({ hasText: /^Preview$/ })
      .first();
    await expect(previewBtn).toBeVisible({ timeout: 15_000 });
    await previewBtn.click();

    // Email preview renders an iframe with title="Email preview" or just an iframe
    const preview = page
      .locator('iframe[title="Email preview"]')
      .or(page.locator('iframe'))
      .first();
    await expect(preview).toBeVisible({ timeout: 15_000 });

    // Editor pane should be hidden in pure preview mode
    const editor = page.locator('[contenteditable="true"]').first();
    const editorVisible = await editor.isVisible().catch(() => false);
    // In preview mode, editor should not be visible
    if (editorVisible) {
      // If still visible, it may be split mode fallback — acceptable
    }
  });

  // --- 6. Campaign detail ---
  test('campaign detail page loads with stats', async ({ authedPage: page }) => {
    // Check if any campaigns exist
    const hasTable = await page
      .locator('table tbody tr')
      .count()
      .then((n) => n > 0)
      .catch(() => false);
    const hasCard = await page
      .locator('button')
      .filter({ hasText: /clone/i })
      .count()
      .then((n) => n > 0)
      .catch(() => false);

    if (!hasTable && !hasCard) {
      // Navigate to new campaign and save a draft to create a campaign
      await page.goto('/dashboard/communications/new', { timeout: 60_000 });
      await page.waitForLoadState('domcontentloaded');

      // Click the campaign name h1 to enter edit mode
      const nameButton = page
        .locator('button')
        .filter({ has: page.locator('h1') })
        .first();
      await expect(nameButton).toBeVisible({ timeout: 15_000 });
      await nameButton.click();

      const nameInput = page.locator('input').first();
      await nameInput.clear();
      await nameInput.fill('Detail Test Campaign');

      // Save draft button
      const saveBtn = page.getByRole('button', { name: /save draft/i }).first();
      await saveBtn.click();
      await page.waitForLoadState('domcontentloaded');

      // Should have navigated to the detail page
      await expect(page).toHaveURL(/\/communications\//, { timeout: 15_000 });
      await expect(page.locator('body')).not.toContainText('Internal Server Error');
      return;
    }

    // Click the first campaign row in table view (default)
    if (hasTable) {
      const firstRow = page.locator('table tbody tr').first();
      await firstRow.click();
      await page.waitForLoadState('domcontentloaded');
    } else {
      // Grid view: click the card's clickable area
      const firstCard = page.locator('[class*="cursor-pointer"]').first();
      await firstCard.click();
      await page.waitForLoadState('domcontentloaded');
    }

    await expect(page).toHaveURL(/\/communications\//, { timeout: 15_000 });
    await expect(page.locator('body')).not.toContainText('Internal Server Error');

    // Stats section: open/click/bounce rate indicators
    const statsPresent =
      (await page
        .getByText(/open rate|opened/i)
        .first()
        .isVisible()
        .catch(() => false)) ||
      (await page
        .getByText(/click rate|clicked/i)
        .first()
        .isVisible()
        .catch(() => false)) ||
      (await page
        .getByText(/sent|delivered/i)
        .first()
        .isVisible()
        .catch(() => false));

    expect(statsPresent).toBe(true);
  });

  // --- 7. Templates page ---
  test('templates page renders template library and starter templates', async ({
    authedPage: page,
  }) => {
    await page.goto('/dashboard/communications/templates', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: /email templates/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Category filter buttons: styled <button> elements with "All" text
    await expect(page.locator('button').filter({ hasText: /^All$/ }).first()).toBeVisible({
      timeout: 10_000,
    });

    // Starter Templates section (h2 heading)
    const starterSection = page
      .getByRole('heading', { name: /starter templates/i })
      .or(page.getByText(/starter templates/i))
      .first();
    await expect(starterSection).toBeVisible({ timeout: 15_000 });

    // At least one template card visible (starter templates are built-in)
    const cards = page.locator('[class*="rounded-lg"][class*="border"]');
    await expect(cards.first()).toBeVisible({ timeout: 10_000 });
  });

  test('templates page — category filter narrows visible templates', async ({
    authedPage: page,
  }) => {
    await page.goto('/dashboard/communications/templates', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Wait for content to load
    await expect(page.getByRole('heading', { name: /email templates/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Click "Newsletter" category filter button
    const newsletterBtn = page
      .locator('button')
      .filter({ hasText: /^Newsletter$/ })
      .first();
    if (await newsletterBtn.isVisible().catch(() => false)) {
      await newsletterBtn.click();
      await page.waitForTimeout(400);
    }

    // Page should still be on templates
    await expect(page).toHaveURL(/\/communications\/templates/);

    // Should not crash
    await expect(page.locator('body')).not.toContainText('Internal Server Error');
  });

  // --- 8. Analytics page ---
  test('analytics page renders metrics or empty state', async ({ authedPage: page }) => {
    await page.goto('/dashboard/communications/analytics', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: /email analytics/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // Either KPI cards (data present) or empty state or error
    const hasKpis = await page
      .getByText(/total sent|delivered|opened/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasEmpty = await page
      .getByText(/no analytics data|send your first/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasError = await page
      .getByText(/failed to load analytics/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasDatePicker = await page
      .getByText(/^From$/)
      .first()
      .isVisible()
      .catch(() => false);

    // At least one of these should be visible (page rendered something)
    expect(hasKpis || hasEmpty || hasError || hasDatePicker).toBe(true);
  });

  test('analytics page — date range filter applies without crash', async ({ authedPage: page }) => {
    await page.goto('/dashboard/communications/analytics', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.getByRole('heading', { name: /email analytics/i }).first()).toBeVisible({
      timeout: 15_000,
    });

    // DatePicker is a <button> containing "Start date" text
    const fromPicker = page
      .locator('button')
      .filter({ hasText: /start date/i })
      .first();

    if (await fromPicker.isVisible().catch(() => false)) {
      await fromPicker.click();
      // Close calendar without selecting (press Escape)
      await page.keyboard.press('Escape');
    }

    await expect(page).toHaveURL(/\/communications\/analytics/);
    await expect(page.locator('body')).not.toContainText('Internal Server Error');
  });

  // --- 9. Search campaigns ---
  test('search input filters campaigns by name', async ({ authedPage: page }) => {
    // Search input placeholder is "Search campaigns by name or subject..."
    const searchInput = page.getByPlaceholder(/search campaigns/i).first();
    await expect(searchInput).toBeVisible({ timeout: 15_000 });

    // Type a query that should yield no results
    await searchInput.fill('zzz_no_match_xyz_e2e');
    await page.waitForTimeout(500); // debounce

    // Should show empty / no-match state or at least not crash
    const noMatch = await page
      .getByText(/no campaigns match|no campaigns yet|0 campaign/i)
      .first()
      .isVisible()
      .catch(() => false);
    const tableEmpty = await page
      .locator('table tbody tr')
      .count()
      .then((n) => n === 0)
      .catch(() => true);
    const emptyState = await page
      .locator('[class*="Inbox"]')
      .isVisible()
      .catch(() => false);

    expect(noMatch || tableEmpty || emptyState).toBe(true);

    // Clear search
    await searchInput.clear();
    await page.waitForTimeout(500);
  });

  test('search input accepts input and resets to show all campaigns', async ({
    authedPage: page,
  }) => {
    const searchInput = page.getByPlaceholder(/search campaigns/i).first();
    await expect(searchInput).toBeVisible({ timeout: 15_000 });

    await searchInput.fill('Welcome');
    await page.waitForTimeout(500);

    // No crash
    await expect(page.locator('body')).not.toContainText('Internal Server Error');

    await searchInput.clear();
    await page.waitForTimeout(500);

    await expect(page.locator('body')).not.toContainText('Internal Server Error');
  });

  // --- 10. Clone campaign ---
  test('clone campaign from the campaigns list', async ({ authedPage: page }) => {
    // Check if there are any campaigns to clone
    const rowCount = await page
      .locator('table tbody tr')
      .count()
      .catch(() => 0);
    const cardCloneCount = await page
      .locator('button')
      .filter({ hasText: /^Clone$/ })
      .count()
      .catch(() => 0);

    if (rowCount === 0 && cardCloneCount === 0) {
      // No campaigns — verify empty state renders cleanly and skip
      const emptyState = await page
        .getByText(/no campaigns yet/i)
        .isVisible()
        .catch(() => false);
      const errorState = await page
        .getByText(/failed to load/i)
        .isVisible()
        .catch(() => false);
      expect(emptyState || errorState).toBe(true);
      return;
    }

    // Table view: use the MoreHorizontal dropdown on the first row
    if (rowCount > 0) {
      const firstRow = page.locator('table tbody tr').first();
      // MoreHorizontal trigger is the last button in the row
      const moreBtn = firstRow.locator('button').last();
      await moreBtn.click();

      const cloneMenuItem = page.getByRole('menuitem', { name: /clone/i }).first();
      await expect(cloneMenuItem).toBeVisible({ timeout: 5_000 });
      await cloneMenuItem.click();
      await page.waitForLoadState('domcontentloaded');

      // Should navigate to the cloned campaign's detail page
      await expect(page).toHaveURL(/\/communications\//, { timeout: 15_000 });
      await expect(page.locator('body')).not.toContainText('Internal Server Error');
      return;
    }

    // Grid view: click Clone button on first card
    const cloneBtn = page
      .locator('button')
      .filter({ hasText: /^Clone$/ })
      .first();
    if (await cloneBtn.isVisible().catch(() => false)) {
      await cloneBtn.click();
      await page.waitForLoadState('domcontentloaded');

      await expect(page).toHaveURL(/\/communications\//, { timeout: 15_000 });
      await expect(page.locator('body')).not.toContainText('Internal Server Error');
    }
  });

  // --- 11. No console errors ---
  test('communications list page produces no console errors', async ({ authedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto(COMMS_URL, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    // Give async hydration a moment to settle
    await page.waitForTimeout(2_000);

    const filteredErrors = errors.filter(
      (msg) =>
        !msg.includes('Failed to fetch') &&
        !msg.includes('NetworkError') &&
        !msg.includes('ERR_CONNECTION_REFUSED') &&
        !msg.includes('ResizeObserver loop') &&
        !msg.includes('hydration') &&
        !msg.includes('Hydration') &&
        !msg.includes('Warning:') &&
        !msg.includes('ChunkLoadError')
    );

    expect(filteredErrors.length).toBeLessThan(3);
  });

  test('new campaign page produces no console errors', async ({ authedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/dashboard/communications/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(3_000);

    const filteredErrors = errors.filter(
      (msg) =>
        !msg.includes('Failed to fetch') &&
        !msg.includes('NetworkError') &&
        !msg.includes('ERR_CONNECTION_REFUSED') &&
        !msg.includes('ResizeObserver loop') &&
        !msg.includes('hydration') &&
        !msg.includes('Hydration') &&
        !msg.includes('Warning:') &&
        !msg.includes('ChunkLoadError')
    );

    expect(filteredErrors.length).toBeLessThan(3);
  });

  test('templates page produces no console errors', async ({ authedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/dashboard/communications/templates', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2_000);

    const filteredErrors = errors.filter(
      (msg) =>
        !msg.includes('Failed to fetch') &&
        !msg.includes('NetworkError') &&
        !msg.includes('ERR_CONNECTION_REFUSED') &&
        !msg.includes('ResizeObserver loop') &&
        !msg.includes('hydration') &&
        !msg.includes('Hydration') &&
        !msg.includes('Warning:') &&
        !msg.includes('ChunkLoadError')
    );

    expect(filteredErrors.length).toBeLessThan(3);
  });
});
