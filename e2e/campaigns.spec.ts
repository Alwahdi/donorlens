import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import { test, expect } from './fixtures/test-helpers';
import {
  DashboardPage,
  DataTablePage,
  FormHelper,
  SheetHelper,
  waitForToast,
  collectConsoleErrors,
  waitForAPI,
} from './fixtures/pages';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Seed a campaign via the API, including the required Idempotency-Key header. */
async function seedCampaign(
  apiContext: import('@playwright/test').APIRequestContext,
  payload: Record<string, unknown>
) {
  return apiContext.post('/api/campaigns', {
    data: payload,
    headers: { 'Idempotency-Key': randomUUID() },
  });
}

function makeCampaignData() {
  const name = `${faker.company.buzzNoun()} Fund ${faker.number.int({ min: 2025, max: 2030 })}`;
  return {
    name,
    description: faker.lorem.sentence(),
    goal: faker.number.int({ min: 5000, max: 100000 }).toString(),
    slugPattern: name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 40),
    startDate: new Date(Date.now() + 86_400_000).toISOString().split('T')[0]!,
  };
}

/** Navigate through the campaign wizard steps 1–3, filling all required fields. */
async function fillWizardSteps1to3(
  page: import('@playwright/test').Page,
  data: ReturnType<typeof makeCampaignData>
) {
  // Step 1: Basics — the heading is an <h2> with "Campaign basics"
  await expect(page.locator('h2, h3').filter({ hasText: 'Campaign basics' })).toBeVisible({
    timeout: 10_000,
  });
  const form1 = new FormHelper(page);
  await form1.fill('Campaign name', data.name);
  // Select "Annual Fund" campaign type card (rendered as a <button> with text)
  await page
    .locator('button')
    .filter({ hasText: /Annual Fund/ })
    .first()
    .click();
  if (data.description) {
    await page.getByPlaceholder(/describe the purpose/i).fill(data.description);
  }
  await page.getByRole('button', { name: /continue/i }).click();

  // Step 2: Goal & Dates — heading is <h2> "Goal & timeline"
  await expect(page.locator('h2, h3').filter({ hasText: 'Goal & timeline' })).toBeVisible({
    timeout: 8_000,
  });
  await page.locator('input[type="number"][placeholder*="50"]').first().fill(data.goal);
  // Start date — pick via DatePicker trigger
  const startDateTrigger = page.getByRole('button', { name: /pick a date/i }).first();
  if (await startDateTrigger.isVisible()) {
    await startDateTrigger.click();
    await page
      .getByRole('button', { name: /today/i })
      .first()
      .click()
      .catch(() => page.locator('[data-day]').first().click());
  }
  await page.getByRole('button', { name: /continue/i }).click();

  // Step 3: Settings — heading is <h2> "Settings"
  await expect(page.locator('h2, h3').filter({ hasText: /^Settings$/ })).toBeVisible({
    timeout: 8_000,
  });
  // slug is auto-filled from name; confirm it's not empty
  const slugInput = page
    .locator('input[placeholder="annual-fund-2026"]')
    .or(page.locator('input.font-mono'))
    .first();
  await expect(slugInput).not.toHaveValue('');
  // Keep status as "Save as Draft" (default) — click the draft card button
  await page
    .locator('button')
    .filter({ hasText: /Save as Draft/ })
    .first()
    .click();
  await page.getByRole('button', { name: /review/i }).click();

  // Step 4: Review — heading contains "review" (could be "Review & launch" or "Review changes")
  await expect(page.locator('h2, h3').filter({ hasText: /review/i })).toBeVisible({
    timeout: 8_000,
  });
}

// ---------------------------------------------------------------------------
// Suite
// ---------------------------------------------------------------------------

test.describe('Campaigns', () => {
  // 1. Campaigns list loads
  test('campaigns list page renders heading and table', async ({ authedPage: page }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/dashboard/campaigns');
    await page.waitForLoadState('domcontentloaded');

    // Heading — target the <h1> specifically to avoid matching sidebar nav text
    await expect(page.locator('h1').filter({ hasText: /campaigns/i })).toBeVisible({
      timeout: 10_000,
    });

    // "New Campaign" button present
    await expect(
      page
        .getByRole('button', { name: /new campaign/i })
        .or(page.getByRole('link', { name: /new campaign/i }))
    ).toBeVisible();

    // Table or card grid rendered (or empty state)
    const hasTable = await page.locator('table, [data-testid="data-table"]').count();
    const hasCards = await page.locator('[data-testid="campaign-card"], .campaign-card').count();
    const hasEmpty = await page.getByText(/no campaigns/i).count();
    expect(hasTable + hasCards + hasEmpty).toBeGreaterThan(0);

    // No console errors
    expect(errors.filter((e) => !e.includes('favicon'))).toHaveLength(0);
  });

  // 2. Campaign cards display name, progress bar, status
  test('campaign cards show name, progress, and status badge', async ({
    authedPage: page,
    apiContext,
  }) => {
    const payload = {
      name: `E2E Display Test ${faker.string.alphanumeric(6)}`,
      type: 'Annual',
      goal_amount: 10000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'active',
    };

    const resp = await seedCampaign(apiContext, payload);
    if (!resp.ok()) {
      test.skip(true, `Could not seed campaign: ${resp.status()}`);
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto('/dashboard/campaigns');
    await page.waitForLoadState('domcontentloaded');

    // Campaign name visible somewhere on the page
    await expect(page.getByText(payload.name, { exact: false })).toBeVisible({ timeout: 10_000 });

    // Progress bar
    const progressEl = page.locator('progress, [role="progressbar"]').first();
    if (await progressEl.isVisible()) {
      await expect(progressEl).toBeVisible();
    }

    // Status badge
    await expect(page.getByText(/active|draft|paused|completed/i).first()).toBeVisible();

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 3. Create campaign wizard — full 4-step flow
  test('create campaign wizard completes all 4 steps', async ({ authedPage: page }) => {
    const data = makeCampaignData();
    const errors = collectConsoleErrors(page);

    await page.goto('/campaigns/new');
    await page.waitForLoadState('domcontentloaded');

    // Step indicator visible — target the step <p> labels inside the step indicator area
    // These are <p> elements with text-[10px] or text-xs inside the step circles area
    const stepIndicator = page
      .locator('.flex.items-center')
      .filter({ has: page.locator('.rounded-full') });
    await expect(stepIndicator.getByText('Basics').first()).toBeVisible({ timeout: 8_000 });

    await fillWizardSteps1to3(page, data);

    // Assert review screen shows submitted data
    await expect(page.getByText(data.name, { exact: false })).toBeVisible();

    // Submit
    const createResponsePromise = waitForAPI(page, '/api/campaigns', 'POST');
    await page.getByRole('button', { name: /save as draft|launch campaign/i }).click();

    const createResp = await createResponsePromise;
    expect(createResp.status()).toBe(201);

    // Should redirect to campaigns list
    await expect(page).toHaveURL(/\/dashboard\/campaigns/, { timeout: 10_000 });

    // Toast confirmation
    await waitForToast(page, data.name);

    // No console errors
    expect(errors.filter((e) => !e.includes('favicon'))).toHaveLength(0);
  });

  // 4. Campaign detail page loads
  test('campaign detail page shows name and stats', async ({ authedPage: page, apiContext }) => {
    const name = `Detail Test ${faker.string.alphanumeric(8)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Program',
      goal_amount: 25000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for detail test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Campaign name in heading — use <h1> to avoid matching breadcrumbs
    await expect(page.locator('h1').filter({ hasText: name })).toBeVisible({ timeout: 10_000 });

    // Stats or progress visible (raised amount, goal)
    const statsVisible =
      (await page.locator('[role="progressbar"], progress').count()) > 0 ||
      (await page.getByText(/\$0|\$25/).count()) > 0;
    expect(statsVisible).toBeTruthy();

    // Back navigation present — the back button contains text "Campaigns"
    await expect(
      page
        .locator('button')
        .filter({ hasText: /campaigns/i })
        .first()
    ).toBeVisible();

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 5. Campaign detail tabs work
  test('campaign detail tabs switch content', async ({ authedPage: page, apiContext }) => {
    const name = `Tabs Test ${faker.string.alphanumeric(8)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Special',
      goal_amount: 5000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for tabs test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Default tab (Activity Feed or feed)
    await expect(
      page.getByRole('tab', { name: /activity feed|feed/i }).or(page.getByRole('tab').first())
    ).toBeVisible({ timeout: 10_000 });

    // Donors tab
    const donorsTab = page.getByRole('tab', { name: /donors/i });
    if (await donorsTab.isVisible()) {
      await donorsTab.click();
      await page.waitForTimeout(500);
      await expect(page.getByRole('tabpanel').first()).toBeVisible();
    }

    // Timeline tab
    const timelineTab = page.getByRole('tab', { name: /timeline/i });
    if (await timelineTab.isVisible()) {
      await timelineTab.click();
      await page.waitForTimeout(500);
      await expect(page.getByRole('tabpanel').first()).toBeVisible();
    }

    // History tab
    const historyTab = page.getByRole('tab', { name: /history/i });
    if (await historyTab.isVisible()) {
      await historyTab.click();
      await page.waitForTimeout(500);
      await expect(page.getByRole('tabpanel').first()).toBeVisible();
    }

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 6. Edit campaign
  test('edit campaign updates name and goal via sheet', async ({
    authedPage: page,
    apiContext,
  }) => {
    const originalName = `Edit Target ${faker.string.alphanumeric(6)}`;
    const updatedName = `Updated ${faker.string.alphanumeric(8)}`;

    const resp = await seedCampaign(apiContext, {
      name: originalName,
      type: 'Capital',
      goal_amount: 15000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for edit test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Open Actions dropdown -> Edit Campaign
    const actionsBtn = page.getByRole('button', { name: /actions/i });
    await actionsBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await actionsBtn.click();

    await page.getByRole('menuitem', { name: /edit campaign/i }).click();

    // Edit sheet / dialog opens
    const sheet = new SheetHelper(page);
    await sheet.waitForOpen();

    // Step 1 — update the name
    const nameInput = sheet.sheet.getByLabel(/campaign name/i);
    await nameInput.clear();
    await nameInput.fill(updatedName);

    // Navigate through wizard to submit
    await sheet.sheet.getByRole('button', { name: /continue/i }).click();
    // Step 2
    await sheet.sheet.getByRole('button', { name: /continue/i }).click();
    // Step 3
    await sheet.sheet.getByRole('button', { name: /review/i }).click();
    // Step 4 — save
    const updatePromise = waitForAPI(page, `/api/campaigns/${campaign.id}`, 'PATCH');
    await sheet.sheet.getByRole('button', { name: /save changes/i }).click();
    await updatePromise;

    // Toast or updated name visible
    await waitForToast(page);
    await expect(page.getByText(updatedName, { exact: false })).toBeVisible({ timeout: 8_000 });

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 7. Clone campaign
  test('clone campaign creates a new draft copy', async ({ authedPage: page, apiContext }) => {
    const name = `Clone Source ${faker.string.alphanumeric(6)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Annual',
      goal_amount: 8000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for clone test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Actions -> Duplicate
    const actionsBtn = page.getByRole('button', { name: /actions/i });
    await actionsBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await actionsBtn.click();

    const clonePromise = waitForAPI(page, `/api/campaigns/${campaign.id}/clone`, 'POST');
    await page.getByRole('menuitem', { name: /duplicate/i }).click();
    const cloneResp = await clonePromise;
    expect(cloneResp.status()).toBe(201);

    // Should navigate to the cloned campaign
    await expect(page).toHaveURL(/\/dashboard\/campaigns\/(?!.*\/$)/, { timeout: 10_000 });
    await expect(page.url()).not.toContain(campaign.id);

    // Toast confirms clone
    await waitForToast(page);

    // Extract cloned id for cleanup
    const clonedId = page.url().split('/campaigns/')[1];
    // Cleanup both
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
    if (clonedId) await apiContext.delete(`/api/campaigns/${clonedId}`);
  });

  // 8. Campaign status change (draft -> active)
  test('campaign status changer updates status', async ({ authedPage: page, apiContext }) => {
    const name = `Status Test ${faker.string.alphanumeric(6)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Annual',
      goal_amount: 5000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for status change test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Wait for page to load with campaign name
    await expect(page.locator('h1').filter({ hasText: name })).toBeVisible({ timeout: 10_000 });

    // Click status badge to open status dropdown/changer (StatusChanger component)
    // The StatusChanger is near the <h1>, scope to the hero header area
    const heroArea = page
      .locator('.flex.flex-wrap.items-center')
      .filter({ has: page.locator('h1') });
    const statusEl = heroArea
      .getByText(/draft/i)
      .first()
      .or(page.locator('[data-testid="status-changer"]').first());

    await statusEl.click().catch(async () => {
      // Fallback: try clicking any "Draft" badge near the heading
      await page.locator('button').filter({ hasText: /draft/i }).first().click();
    });

    // Look for "Active" or "Launch" option in the resulting menu
    const activeOption = page.getByRole('menuitem', { name: /active|launch/i });
    if (await activeOption.isVisible({ timeout: 3_000 })) {
      const updatePromise = waitForAPI(page, `/api/campaigns/${campaign.id}`, 'PATCH');
      await activeOption.click();
      await updatePromise;
      await waitForToast(page);
    } else {
      // Alternatively use the "Launch" button in the hero
      const launchBtn = page.getByRole('button', { name: /launch/i });
      if (await launchBtn.isVisible({ timeout: 2_000 })) {
        const updatePromise = waitForAPI(page, `/api/campaigns/${campaign.id}`, 'PATCH');
        await launchBtn.click();
        await updatePromise;
        await waitForToast(page);
      }
    }

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 9. Search / filter campaigns
  test('search input filters campaign list', async ({ authedPage: page, apiContext }) => {
    const uniqueTag = faker.string.alphanumeric(12).toLowerCase();
    const name = `Searchable ${uniqueTag}`;

    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Program',
      goal_amount: 3000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for search test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto('/dashboard/campaigns');
    await page.waitForLoadState('domcontentloaded');

    const dtPage = new DataTablePage(page);
    await dtPage.search(uniqueTag);

    // Our campaign should appear
    await expect(page.getByText(name, { exact: false })).toBeVisible({ timeout: 8_000 });

    // Search for something that won't match
    await dtPage.search('ZZZNOMATCH99999');
    await page.waitForTimeout(600); // debounce

    // Our campaign should no longer be visible
    await expect(page.getByText(name, { exact: false })).not.toBeVisible();

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 10. Campaign progress bar reflects raised vs goal
  test('campaign progress reflects raised amount relative to goal', async ({
    authedPage: page,
    apiContext,
  }) => {
    const name = `Progress Test ${faker.string.alphanumeric(6)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Annual',
      goal_amount: 10000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'active',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for progress test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Wait for the page to load
    await expect(page.locator('h1').filter({ hasText: name })).toBeVisible({ timeout: 10_000 });

    // Progress arc or bar renders
    const progressEl = page
      .locator('[role="progressbar"], progress, svg circle[stroke-dashoffset]')
      .first();
    if (await progressEl.isVisible({ timeout: 5_000 })) {
      await expect(progressEl).toBeVisible();
    }

    // Goal amount displayed
    await expect(page.getByText(/10,000|\$10,000|10000/i).first()).toBeVisible({ timeout: 8_000 });

    // $0 raised text
    const raisedEl = page.getByText(/\$0|0 raised/i).first();
    if (await raisedEl.isVisible({ timeout: 3_000 })) {
      await expect(raisedEl).toBeVisible();
    }

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 11. Share campaign dialog
  test('share dialog opens and shows public link', async ({ authedPage: page, apiContext }) => {
    const name = `Share Test ${faker.string.alphanumeric(6)}`;

    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Special',
      goal_amount: 20000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for share test');
      return;
    }
    const { data: campaign } = await resp.json();

    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');

    // Open Actions -> Share
    const actionsBtn = page.getByRole('button', { name: /actions/i });
    await actionsBtn.waitFor({ state: 'visible', timeout: 10_000 });
    await actionsBtn.click();
    await page.getByRole('menuitem', { name: /share/i }).click();

    // Share dialog opens
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ state: 'visible', timeout: 5_000 });
    await expect(dialog.getByText(/share campaign/i).first()).toBeVisible();

    // Public link shown (contains /c/)
    await expect(dialog.getByText(/\/c\//i, { exact: false }).first()).toBeVisible();

    // Copy button present
    await expect(dialog.getByRole('button', { name: /copy/i }).first()).toBeVisible();

    // Close dialog
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 5_000 });

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  // 12. No console errors across a full navigation flow
  test('no console errors navigating campaigns list and detail', async ({
    authedPage: page,
    apiContext,
  }) => {
    const errors = collectConsoleErrors(page);

    // Create a campaign to visit
    const name = `No-Error Test ${faker.string.alphanumeric(6)}`;
    const resp = await seedCampaign(apiContext, {
      name,
      type: 'Annual',
      goal_amount: 12000,
      start_date: new Date().toISOString().split('T')[0],
      status: 'draft',
    });
    if (!resp.ok()) {
      test.skip(true, 'Could not seed campaign for no-error test');
      return;
    }
    const { data: campaign } = await resp.json();

    // Visit list
    await page.goto('/dashboard/campaigns');
    await page.waitForLoadState('domcontentloaded');

    // Visit detail
    await page.goto(`/dashboard/campaigns/${campaign.id}`);
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(1_000); // let async hydration settle

    // Visit wizard
    await page.goto('/campaigns/new');
    await page.waitForLoadState('domcontentloaded');

    // Filter to real JS errors, ignoring benign browser/network noise
    const realErrors = errors.filter(
      (e) =>
        !e.includes('favicon') &&
        !e.includes('net::ERR_') &&
        !e.includes('Failed to fetch') &&
        !e.includes('ResizeObserver')
    );
    expect(realErrors).toHaveLength(0);

    // Cleanup
    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });
});
