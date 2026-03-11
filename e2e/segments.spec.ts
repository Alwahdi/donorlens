import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import type { APIRequestContext } from '@playwright/test';
import { test, expect } from './fixtures/test-helpers';
import { SheetHelper, waitForToast, waitForAPI, collectConsoleErrors } from './fixtures/pages';

// ---------------------------------------------------------------------------
// API seed helpers
// ---------------------------------------------------------------------------

async function createSegmentViaAPI(apiContext: APIRequestContext, name?: string) {
  const segName = name ?? `E2E Seed ${faker.string.alphanumeric(6)}`;
  const res = await apiContext.post('/api/segments', {
    data: {
      name: segName,
      description: 'Seeded by e2e test',
      rules: {
        combinator: 'and',
        rules: [{ field: 'totalGiven', operator: '>=', value: 0 }],
      },
      isDynamic: true,
    },
    headers: { 'Idempotency-Key': randomUUID() },
  });
  if (!res.ok()) throw new Error(`Failed to create segment: ${res.status()} ${await res.text()}`);
  const body = await res.json();
  return body.data as { id: string; name: string };
}

async function deleteSegmentViaAPI(apiContext: APIRequestContext, segmentId: string) {
  await apiContext.delete(`/api/segments/${segmentId}`);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const SEGMENTS_PATH = '/dashboard/segments';

/** Navigate to segments page and wait for it to be ready. */
async function gotoSegments(page: import('@playwright/test').Page) {
  await page.goto(SEGMENTS_PATH, { timeout: 60_000, waitUntil: 'domcontentloaded' });
  // Wait for the heading to confirm page is rendered
  await expect(page.locator('h1')).toContainText(/smart segments/i, { timeout: 15_000 });
}

/** Wait for segments data to load (either cards or empty state appear). */
async function waitForSegmentsLoaded(page: import('@playwright/test').Page) {
  // Wait for skeleton to disappear and content to appear
  await page.waitForTimeout(1_000);
  // Either segment cards, empty state, or search-no-results should be present
  await expect(
    page
      .locator('[role="button"][tabindex="0"]')
      .first()
      .or(page.getByText(/no segments yet/i))
      .or(page.getByText(/no segments matching/i))
  ).toBeVisible({ timeout: 15_000 });
}

/** Open "New Segment" sheet and proceed past the choose step to the form. */
async function openCreateSheetOnForm(page: import('@playwright/test').Page) {
  await page.getByRole('button', { name: /new segment/i }).click();
  const sheet = new SheetHelper(page);
  await sheet.waitForOpen();
  // Click "Start from scratch" to move to the form step
  await page.getByText('Start from scratch').click();
  // Wait for the Name input to be visible (confirms form step is rendered)
  await expect(page.locator('#seg-name')).toBeVisible({ timeout: 5_000 });
  return sheet;
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

test.describe('Segments', () => {
  // -------------------------------------------------------------------------
  // 1. Segments page loads
  // -------------------------------------------------------------------------
  test('segments page loads with heading and content', async ({ authedPage }) => {
    const errors = collectConsoleErrors(authedPage);

    await gotoSegments(authedPage);

    await expect(authedPage.locator('h1')).toContainText(/smart segments/i);
    await expect(authedPage.getByRole('button', { name: /new segment/i })).toBeVisible();
    await expect(authedPage.getByPlaceholder(/search segments/i)).toBeVisible();

    // Either segment cards or an empty state should be present
    await waitForSegmentsLoaded(authedPage);

    expect(errors.filter((e) => !e.includes('favicon'))).toHaveLength(0);
  });

  // -------------------------------------------------------------------------
  // 2. Create segment sheet opens
  // -------------------------------------------------------------------------
  test('create segment sheet opens with name and rule builder', async ({ authedPage }) => {
    await gotoSegments(authedPage);

    await authedPage.getByRole('button', { name: /new segment/i }).click();

    const sheet = new SheetHelper(authedPage);
    await sheet.waitForOpen();

    // Choose step
    await expect(authedPage.getByText(/create segment/i).first()).toBeVisible();
    await expect(authedPage.getByText(/start from scratch/i)).toBeVisible();
    await expect(authedPage.getByText(/or pick a template/i)).toBeVisible();

    // Move to form step
    await authedPage.getByText('Start from scratch').click();

    await expect(authedPage.locator('#seg-name')).toBeVisible({ timeout: 5_000 });
    await expect(authedPage.locator('#seg-desc')).toBeVisible();
    await expect(authedPage.getByText(/rules/i)).toBeVisible();
    // Add Rule button should be visible inside the rule builder
    await expect(authedPage.getByRole('button', { name: /add rule/i }).first()).toBeVisible();
  });

  // -------------------------------------------------------------------------
  // 3. Create a segment
  // -------------------------------------------------------------------------
  test('creates a new segment with a donor_status rule', async ({ authedPage }) => {
    const segmentName = `E2E Segment ${faker.string.alphanumeric(6)}`;

    await gotoSegments(authedPage);

    const sheet = await openCreateSheetOnForm(authedPage);

    // Fill name
    await authedPage.locator('#seg-name').fill(segmentName);

    // Add a rule: Donor Status = Active
    await authedPage
      .getByRole('button', { name: /add rule/i })
      .first()
      .click();
    await authedPage.waitForTimeout(300);

    // The new rule row appears with field=totalGiven by default.
    // The SegmentBuilder uses Radix Select components (rendered as button[role="combobox"]).
    // Click the first Select trigger (field select) to change it to "Donor Status".
    // The field select is the first one in the newly added rule row.
    const selectTriggers = authedPage.locator('button[role="combobox"]');
    // The first combobox in the rule area is the field selector
    await selectTriggers.first().click();
    await authedPage.waitForTimeout(200);
    await authedPage.getByRole('option', { name: 'Donor Status' }).click();
    await authedPage.waitForTimeout(300);

    // After selecting "Donor Status", operator defaults to "is" and enum value select appears.
    // Now we have 3 select triggers: field, operator, value (enum). Select "Active" from the last.
    await authedPage.locator('button[role="combobox"]').last().click();
    await authedPage.waitForTimeout(200);
    await authedPage.getByRole('option', { name: 'Active' }).click();

    // Submit
    const apiResponse = waitForAPI(authedPage, '/api/segments', 'POST');
    await authedPage.getByRole('button', { name: /create segment/i }).click();
    await apiResponse;

    await waitForToast(authedPage, 'Segment created');
    await sheet.waitForClosed();
  });

  // -------------------------------------------------------------------------
  // 4. Segment appears in list after creation
  // -------------------------------------------------------------------------
  test('newly created segment appears in the list', async ({ authedPage }) => {
    const segmentName = `E2E List ${faker.string.alphanumeric(6)}`;

    await gotoSegments(authedPage);

    await openCreateSheetOnForm(authedPage);
    await authedPage.locator('#seg-name').fill(segmentName);

    // Add rule: Total Given > 0 (default field is totalGiven with operator >)
    await authedPage
      .getByRole('button', { name: /add rule/i })
      .first()
      .click();
    await authedPage.waitForTimeout(300);
    // The default rule has field=totalGiven, operator=>, and an input with placeholder="Value"
    await authedPage.locator('input[placeholder="Value"]').last().fill('0');

    const apiResponse = waitForAPI(authedPage, '/api/segments', 'POST');
    await authedPage.getByRole('button', { name: /create segment/i }).click();
    await apiResponse;

    await waitForToast(authedPage, 'Segment created');

    // Wait for list to refresh and locate the new card by name
    await expect(authedPage.getByText(segmentName, { exact: false })).toBeVisible({
      timeout: 15_000,
    });
  });

  // -------------------------------------------------------------------------
  // 5. Segment detail page
  // -------------------------------------------------------------------------
  test('clicking a segment card navigates to detail page with rules and members', async ({
    authedPage,
    apiContext,
  }) => {
    // Ensure at least one segment exists
    const seeded = await createSegmentViaAPI(apiContext);

    await gotoSegments(authedPage);
    await waitForSegmentsLoaded(authedPage);

    // Find first segment card
    const cards = authedPage.locator('[role="button"][tabindex="0"]');
    await cards.first().waitFor({ state: 'visible', timeout: 15_000 });

    const firstName = await cards.first().locator('h3').textContent();
    await cards.first().click();
    await authedPage.waitForLoadState('domcontentloaded');

    // Should be on /dashboard/segments/:id
    await expect(authedPage).toHaveURL(/\/dashboard\/segments\/.+/, { timeout: 15_000 });

    // Heading matches segment name
    await expect(authedPage.locator('h1').first()).toContainText(firstName!.trim(), {
      timeout: 15_000,
    });

    // Stat cards: Contacts, Last Computed, Type
    await expect(authedPage.getByText(/contacts/i).first()).toBeVisible({ timeout: 15_000 });
    await expect(authedPage.getByText(/last computed/i)).toBeVisible();
    await expect(authedPage.getByText(/type/i)).toBeVisible();

    // Rule summary section
    await expect(authedPage.getByText(/rule summary/i)).toBeVisible();

    // Members section
    await expect(authedPage.getByText(/contacts in segment/i)).toBeVisible();

    // Edit Rules & Refresh buttons
    await expect(authedPage.getByRole('button', { name: /edit rules/i })).toBeVisible();
    await expect(authedPage.getByRole('button', { name: /refresh/i })).toBeVisible();
  });

  // -------------------------------------------------------------------------
  // 6. Add rule group (AND / OR nested group)
  // -------------------------------------------------------------------------
  test('adds a nested AND/OR rule group in the builder', async ({ authedPage }) => {
    await gotoSegments(authedPage);

    await openCreateSheetOnForm(authedPage);
    await authedPage.locator('#seg-name').fill(`Group Test ${faker.string.alphanumeric(4)}`);

    // Click "Add Group" to add a nested rule group
    await authedPage
      .getByRole('button', { name: /add group/i })
      .first()
      .click();
    await authedPage.waitForTimeout(300);

    // A second rule group should appear (depth=1) with its own AND/OR combinator button
    // The combinator buttons show "AND" or "OR" in uppercase (they're plain <button> elements)
    const combinatorButtons = authedPage.locator('button').filter({ hasText: /^AND$|^OR$/ });
    await expect(combinatorButtons).toHaveCount(2, { timeout: 5_000 });

    // Toggle the nested group combinator to OR
    await combinatorButtons.nth(1).click();
    await expect(combinatorButtons.nth(1)).toHaveText('OR');

    // Add a rule inside the nested group
    const addRuleButtons = authedPage.getByRole('button', { name: /add rule/i });
    await addRuleButtons.nth(1).click();
    await authedPage.waitForTimeout(500);

    // Verify nested group now has at least one rule row (combobox count increases)
    const allCombos = authedPage.locator('button[role="combobox"]');
    expect(await allCombos.count()).toBeGreaterThanOrEqual(2);
  });

  // -------------------------------------------------------------------------
  // 7. Preview segment -- member count shown
  // -------------------------------------------------------------------------
  test('preview section shows member count after adding a rule', async ({ authedPage }) => {
    await gotoSegments(authedPage);

    await openCreateSheetOnForm(authedPage);
    await authedPage.locator('#seg-name').fill(`Preview Test ${faker.string.alphanumeric(4)}`);

    // Add rule: Total Given > 0 (preview auto-triggers after 600ms debounce)
    await authedPage
      .getByRole('button', { name: /add rule/i })
      .first()
      .click();
    await authedPage.waitForTimeout(300);
    await authedPage.locator('input[placeholder="Value"]').last().fill('0');

    // Wait for the preview API call
    const previewResponse = waitForAPI(authedPage, '/api/segments/preview', 'POST');
    await previewResponse;

    // Preview section shows contact count (any digit) or "contacts match"
    await expect(authedPage.getByText(/contacts? match/i).first()).toBeVisible({ timeout: 15_000 });
  });

  // -------------------------------------------------------------------------
  // 8. Edit segment
  // -------------------------------------------------------------------------
  test('edits a segment name and rules from the detail page', async ({
    authedPage,
    apiContext,
  }) => {
    // Ensure at least one segment exists
    await createSegmentViaAPI(apiContext);

    await gotoSegments(authedPage);
    await waitForSegmentsLoaded(authedPage);

    const cards = authedPage.locator('[role="button"][tabindex="0"]');
    await cards.first().waitFor({ state: 'visible', timeout: 15_000 });

    // Navigate to detail
    await cards.first().click();
    await authedPage.waitForLoadState('domcontentloaded');
    await expect(authedPage).toHaveURL(/\/dashboard\/segments\/.+/, { timeout: 15_000 });

    // Wait for detail page to fully render
    await expect(authedPage.getByRole('button', { name: /edit rules/i })).toBeVisible({
      timeout: 15_000,
    });

    // Open edit sheet
    await authedPage.getByRole('button', { name: /edit rules/i }).click();

    const editSheet = authedPage.locator('[data-state="open"]').first();
    await editSheet.waitFor({ state: 'visible', timeout: 5_000 });

    // Update name - the edit sheet uses id="edit-seg-name"
    const updatedName = `Updated ${faker.string.alphanumeric(6)}`;
    const nameInput = authedPage.locator('#edit-seg-name');
    await nameInput.clear();
    await nameInput.fill(updatedName);

    // Save
    const updateResponse = waitForAPI(authedPage, '/api/segments/', 'PUT');
    await authedPage.getByRole('button', { name: /save changes/i }).click();
    await updateResponse;

    await waitForToast(authedPage, 'Segment updated');

    // Heading reflects new name
    await expect(authedPage.locator('h1').first()).toContainText(updatedName, { timeout: 15_000 });
  });

  // -------------------------------------------------------------------------
  // 9. Refresh segment -- member count updates
  // -------------------------------------------------------------------------
  test('refreshes a segment from the detail page', async ({ authedPage, apiContext }) => {
    // Ensure at least one segment exists
    await createSegmentViaAPI(apiContext);

    await gotoSegments(authedPage);
    await waitForSegmentsLoaded(authedPage);

    const cards = authedPage.locator('[role="button"][tabindex="0"]');
    await cards.first().waitFor({ state: 'visible', timeout: 15_000 });

    await cards.first().click();
    await authedPage.waitForLoadState('domcontentloaded');

    const refreshBtn = authedPage.getByRole('button', { name: /refresh/i });
    await expect(refreshBtn).toBeVisible({ timeout: 15_000 });
    await expect(refreshBtn).toBeEnabled();

    const refreshResponse = waitForAPI(authedPage, /\/api\/segments\/.+\/refresh/, 'POST');
    await refreshBtn.click();
    await refreshResponse;

    await waitForToast(authedPage, 'Segment refreshed');
  });

  // -------------------------------------------------------------------------
  // 10. Delete segment
  // -------------------------------------------------------------------------
  test('deletes a segment via the card context menu', async ({ authedPage, apiContext }) => {
    // Create a segment via API so we have something to delete
    const segmentName = `Delete Me ${faker.string.alphanumeric(6)}`;
    const seeded = await createSegmentViaAPI(apiContext, segmentName);

    await gotoSegments(authedPage);
    await waitForSegmentsLoaded(authedPage);

    // Locate the newly created card
    const card = authedPage
      .locator('[role="button"][tabindex="0"]', { hasText: segmentName })
      .first();
    await expect(card).toBeVisible({ timeout: 15_000 });

    // Hover to reveal context menu trigger (it has opacity-0 by default via group-hover)
    await card.hover();
    // The menu trigger is the MoreHorizontal button inside the card
    const menuBtn = card
      .locator('button')
      .filter({ has: authedPage.locator('svg') })
      .last();
    await menuBtn.click({ force: true });

    // Set up response listener before clicking Delete
    const deleteResponse = waitForAPI(authedPage, /\/api\/segments\/.+/, 'DELETE');
    // Click Delete in dropdown -- DropdownMenuItem renders as [role="menuitem"]
    await authedPage.getByRole('menuitem', { name: /delete/i }).click();
    await deleteResponse;

    await waitForToast(authedPage, /deleted/i);

    // Card should be gone
    await expect(
      authedPage.locator('[role="button"][tabindex="0"]', { hasText: segmentName })
    ).toHaveCount(0, { timeout: 15_000 });
  });

  // -------------------------------------------------------------------------
  // 11. Search segments
  // -------------------------------------------------------------------------
  test('search filters segments by name', async ({ authedPage, apiContext }) => {
    // Ensure at least one segment exists
    await createSegmentViaAPI(apiContext);

    await gotoSegments(authedPage);
    await waitForSegmentsLoaded(authedPage);

    const cards = authedPage.locator('[role="button"][tabindex="0"]');
    await cards.first().waitFor({ state: 'visible', timeout: 15_000 });

    // Get the name of the first card to use as the search query
    const firstName = (await cards.first().locator('h3').textContent()) ?? '';
    const query = firstName.trim().slice(0, 5); // use first 5 chars as partial query

    const searchInput = authedPage.getByPlaceholder(/search segments/i);
    await searchInput.fill(query);
    await authedPage.waitForTimeout(500); // debounce

    // All visible cards should contain the query in their name
    const visibleCards = authedPage.locator('[role="button"][tabindex="0"]');
    const visibleCount = await visibleCards.count();

    if (visibleCount > 0) {
      for (let i = 0; i < visibleCount; i++) {
        const cardText = await visibleCards.nth(i).textContent();
        expect(cardText?.toLowerCase()).toContain(query.toLowerCase());
      }
    }

    // Clear search -- the X button appears when search is non-empty
    const clearBtn = authedPage
      .locator('input[placeholder="Search segments..."]')
      .locator('..')
      .locator('button');
    if (await clearBtn.isVisible()) {
      await clearBtn.click();
      await authedPage.waitForTimeout(200);
      await expect(searchInput).toHaveValue('');
    }
  });

  // -------------------------------------------------------------------------
  // 12. No console errors on segments page
  // -------------------------------------------------------------------------
  test('no console errors on segments page', async ({ authedPage }) => {
    const errors = collectConsoleErrors(authedPage);

    await gotoSegments(authedPage);

    // Interact a bit to trigger lazy queries
    await authedPage.getByPlaceholder(/search segments/i).fill('test');
    await authedPage.waitForTimeout(300);
    await authedPage.getByPlaceholder(/search segments/i).clear();
    await authedPage.waitForTimeout(300);

    const relevant = errors.filter(
      (e) =>
        !e.includes('favicon') && !e.includes('net::ERR_') && !e.includes('Failed to load resource')
    );
    expect(relevant).toHaveLength(0);
  });
});
