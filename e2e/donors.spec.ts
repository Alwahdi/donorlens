import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { test, expect } from './fixtures/test-helpers';
import {
  DashboardPage,
  DataTablePage,
  SheetHelper,
  FormHelper,
  waitForToast,
  waitForAPI,
  collectConsoleErrors,
} from './fixtures/pages';

// ---------------------------------------------------------------------------
// Shared test data factory
// ---------------------------------------------------------------------------

function makeDonor() {
  return {
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    email: faker.internet.email({ provider: 'e2e-test.donorlens.dev' }),
    phone: faker.phone.number({ style: 'national' }),
    notes: faker.lorem.sentence(),
  };
}

// ---------------------------------------------------------------------------
// Page Objects
// ---------------------------------------------------------------------------

class DonorsListPage {
  readonly dataTable: DataTablePage;

  constructor(private page: import('@playwright/test').Page) {
    this.dataTable = new DataTablePage(page);
  }

  get heading() {
    return this.page.getByRole('heading', { name: 'Donors' });
  }

  get addDonorButton() {
    return this.page.getByRole('button', { name: /add donor/i });
  }

  get searchInput() {
    return this.page.getByPlaceholder(/search/i).first();
  }

  get savedViewsBar() {
    return this.page.locator('[data-testid="saved-views"], [role="tablist"]');
  }

  async goto() {
    await this.page.goto('/dashboard/donors', { timeout: 60_000 });
    await this.page.waitForLoadState('domcontentloaded');
    // Wait for the heading to confirm the page rendered
    await this.heading.waitFor({ state: 'visible', timeout: 15_000 });
  }

  async openAddDonorSheet() {
    await this.addDonorButton.click();
    const sheet = new SheetHelper(this.page);
    await sheet.waitForOpen();
    return sheet;
  }

  async search(query: string) {
    await this.searchInput.fill(query);
    // Wait for debounce + re-render
    await this.page.waitForTimeout(600);
  }

  async clearSearch() {
    await this.searchInput.clear();
    await this.page.waitForTimeout(400);
  }

  async clickPresetView(name: string) {
    await this.page.getByRole('button', { name }).click();
    await this.page.waitForTimeout(300);
  }

  async getRowCount() {
    return this.dataTable.rows.count();
  }

  async clickRow(index: number) {
    await this.dataTable.rows.nth(index).click();
    await this.page.waitForTimeout(500);
  }
}

class DonorDetailPage {
  constructor(private page: import('@playwright/test').Page) {}

  get logInteractionButton() {
    return this.page.getByRole('menuitem', { name: /log interaction/i });
  }

  get editButton() {
    // The edit button has text "Edit" (with optional hidden span for responsiveness)
    return this.page.getByRole('button', { name: /^edit$/i }).first();
  }

  get backButton() {
    return this.page.getByRole('link', { name: /donors/i }).first();
  }

  // Actual tab names: Donations, Activity, Tasks, History
  get donationsTab() {
    return this.page.getByRole('tab', { name: /donations/i });
  }

  get activityTab() {
    return this.page.getByRole('tab', { name: /activity/i });
  }

  get tasksTab() {
    return this.page.getByRole('tab', { name: /tasks/i });
  }

  get historyTab() {
    return this.page.getByRole('tab', { name: /history/i });
  }

  async clickTab(name: string) {
    await this.page.getByRole('tab', { name: new RegExp(name, 'i') }).click();
    await this.page.waitForTimeout(300);
  }

  async openLogInteractionSheet() {
    // Open the more actions dropdown first -- the trigger is a button with MoreHorizontal icon
    // It does NOT have accessible text "more"; find it by the icon or by being the last outline button
    const moreMenu = this.page
      .locator('button')
      .filter({
        has: this.page.locator('svg.lucide-more-horizontal'),
      })
      .first();

    // Fallback: try any button that looks like a more-actions trigger
    if (await moreMenu.isVisible().catch(() => false)) {
      await moreMenu.click();
    } else {
      // Try accessible name approach
      const altMore = this.page.getByRole('button', { name: /more/i }).first();
      await altMore.click();
    }
    await this.page.waitForTimeout(200);

    // Click "Log Interaction" in the dropdown
    await this.page.getByRole('menuitem', { name: /log interaction/i }).click();
    const sheet = new SheetHelper(this.page);
    await sheet.waitForOpen();
    return sheet;
  }

  async openEditSheet() {
    await this.editButton.click();
    const sheet = new SheetHelper(this.page);
    await sheet.waitForOpen();
    return sheet;
  }

  async deleteDonor() {
    // Open the actions menu (MoreHorizontal dropdown trigger)
    const moreMenu = this.page
      .locator('button')
      .filter({
        has: this.page.locator('svg.lucide-more-horizontal'),
      })
      .first();

    if (await moreMenu.isVisible().catch(() => false)) {
      await moreMenu.click();
    } else {
      const altMore = this.page.getByRole('button', { name: /more/i }).first();
      await altMore.click();
    }
    await this.page.waitForTimeout(200);

    // Click "Delete Donor" in the dropdown
    await this.page.getByRole('menuitem', { name: /delete/i }).click();

    // Confirm the alert dialog -- the AlertDialogAction text is "Delete"
    const dialog = this.page.getByRole('alertdialog');
    await dialog.waitFor({ state: 'visible', timeout: 5000 });
    await dialog.getByRole('button', { name: /^delete$/i }).click();

    await this.page.waitForLoadState('domcontentloaded');
  }
}

// ---------------------------------------------------------------------------
// Helper: create a donor via API so tests start with known data
// ---------------------------------------------------------------------------

async function createDonorViaAPI(
  apiContext: import('@playwright/test').APIRequestContext,
  data: ReturnType<typeof makeDonor>
) {
  const res = await apiContext.post('/api/contacts', {
    data: {
      firstName: data.firstName,
      lastName: data.lastName,
      email: data.email,
      phone: data.phone,
      donorStatus: 'prospect',
      notes: data.notes,
    },
    headers: { 'Idempotency-Key': randomUUID() },
  });

  if (!res.ok()) {
    throw new Error(`Failed to create donor via API: ${res.status()} ${await res.text()}`);
  }

  const body = await res.json();
  return body.data as { id: string; firstName: string; lastName: string; email: string };
}

async function deleteDonorViaAPI(
  apiContext: import('@playwright/test').APIRequestContext,
  id: string
) {
  await apiContext.delete(`/api/contacts/${id}`);
}

// ---------------------------------------------------------------------------
// Test suite
// ---------------------------------------------------------------------------

test.describe('Donors page', () => {
  // -- 1. Page loads ----------------------------------------------------------

  test('donors page loads with heading and no console errors', async ({ authedPage, appURL }) => {
    const consoleErrors = collectConsoleErrors(authedPage);
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    await expect(donorsPage.heading).toBeVisible();

    // No JS errors
    expect(
      consoleErrors.filter((e) => !e.includes('Warning:') && !e.includes('hydrat'))
    ).toHaveLength(0);
  });

  // -- 2. Table renders with column headers -----------------------------------

  test('donors table shows expected column headers', async ({ authedPage }) => {
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    const page = authedPage;

    // All six declared columns should be visible in the header row
    await expect(page.getByRole('columnheader', { name: /name/i })).toBeVisible({
      timeout: 10_000,
    });
    await expect(page.getByRole('columnheader', { name: /tier/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /total given/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /engagement/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /last gift/i })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: /risk/i })).toBeVisible();
  });

  // -- 3. Search filters results ----------------------------------------------

  test('search donors filters the table', async ({ authedPage, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Search by unique last name
    await donorsPage.search(donor.lastName);

    const count = await donorsPage.getRowCount();
    expect(count).toBeGreaterThanOrEqual(1);

    // The created donor's name should appear in the results
    await expect(authedPage.getByText(donor.lastName, { exact: false })).toBeVisible({
      timeout: 10_000,
    });

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });

  // -- 4. Add Donor sheet opens -----------------------------------------------

  test('Add Donor sheet opens with required fields', async ({ authedPage }) => {
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    const sheet = await donorsPage.openAddDonorSheet();

    // Form fields visible -- FormLabel renders text like "First Name *"
    // getByLabel matches the label text to the associated input via htmlFor
    await expect(sheet.sheet.getByLabel(/first name/i)).toBeVisible({ timeout: 5_000 });
    await expect(sheet.sheet.getByLabel(/last name/i)).toBeVisible();
    await expect(sheet.sheet.getByLabel(/email/i)).toBeVisible();
    await expect(sheet.sheet.getByLabel(/phone/i)).toBeVisible();
    // Status uses a Select component
    await expect(sheet.sheet.getByLabel(/status/i)).toBeVisible();
    // Notes is below the collapsible address section
    await expect(sheet.sheet.getByLabel(/notes/i)).toBeVisible();

    // Close the sheet
    await authedPage.keyboard.press('Escape');
    await sheet.waitForClosed();
  });

  // -- 5. Create a donor via the sheet ----------------------------------------

  test('creates a new donor through Add Donor sheet', async ({ authedPage }) => {
    const donor = makeDonor();
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    const sheet = await donorsPage.openAddDonorSheet();
    const form = new FormHelper(authedPage, sheet.sheet);

    await form.fill('First Name', donor.firstName);
    await form.fill('Last Name', donor.lastName);
    await form.fill('Email', donor.email);
    await form.fill('Phone', donor.phone);

    // Change status to active -- the Select trigger is associated with label "Status"
    // Click the trigger to open, then select option
    await sheet.selectOption('Status', 'Active');

    const apiPromise = waitForAPI(authedPage, '/api/contacts', 'POST');
    // The submit button text is "Add Donor" (from EntityFormSheet submitLabel)
    await form.submit('Add Donor');
    await apiPromise;

    // Toast confirms creation -- format is "{firstName} {lastName} added"
    await waitForToast(authedPage, `${donor.firstName} ${donor.lastName} added`);

    // Sheet closes
    await sheet.waitForClosed();

    // New donor appears in the table -- search for them
    await donorsPage.search(donor.lastName);
    await expect(authedPage.getByText(donor.lastName, { exact: false })).toBeVisible({
      timeout: 10_000,
    });
  });

  // -- 6. Clicking a row opens the donor peek panel ---------------------------

  test('clicking a donor row opens the detail panel/page', async ({ authedPage, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Search to make sure our donor is the first visible row
    await donorsPage.search(donor.lastName);
    await authedPage.waitForTimeout(400);

    await donorsPage.dataTable.rows.first().click();
    await authedPage.waitForTimeout(500);

    // Clicking a row opens a peek panel (DonorProfilePanel / Sheet) with donor details
    // The donor name should appear in the panel
    await expect(authedPage.getByText(donor.firstName, { exact: false })).toBeVisible({
      timeout: 10_000,
    });
    await expect(authedPage.getByText(donor.lastName, { exact: false })).toBeVisible({
      timeout: 10_000,
    });

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });

  // -- 7. Donor detail tabs load ---------------------------------------------

  test('donor detail tabs are accessible and load without errors', async ({
    authedPage,
    apiContext,
  }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await authedPage.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');

    const detail = new DonorDetailPage(authedPage);

    // Wait for the page to render first
    await authedPage
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    // Donations is the default tab
    await expect(detail.donationsTab).toBeVisible({ timeout: 15_000 });

    // Activity tab
    await detail.clickTab('Activity');
    await expect(detail.activityTab).toHaveAttribute('aria-selected', 'true');

    // Tasks tab
    await detail.clickTab('Tasks');
    await expect(detail.tasksTab).toHaveAttribute('aria-selected', 'true');

    // History tab
    await detail.clickTab('History');
    await expect(detail.historyTab).toHaveAttribute('aria-selected', 'true');

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });

  // -- 8. Log Interaction sheet -----------------------------------------------

  test('logs an interaction from the donor detail page', async ({ authedPage, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await authedPage.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    // Wait for the page content to render
    await authedPage
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    const detail = new DonorDetailPage(authedPage);
    const sheet = await detail.openLogInteractionSheet();
    const form = new FormHelper(authedPage, sheet.sheet);

    // Select interaction type -- label is "Type *"
    // The EntityFormSheet wraps a Select -- use sheet.selectOption
    await sheet.selectOption('Type', 'Call');
    // Subject -- uses SmartInput which wraps Input
    await form.fill('Subject', 'Quarterly check-in call');
    await form.fill('Description', 'Discussed upcoming gala event and pledge renewal.');

    // The API call goes to POST /api/contacts/:id/interactions
    const apiPromise = waitForAPI(authedPage, '/api/contacts', 'POST', 30_000);
    // Submit button text is "Log Interaction" (from EntityFormSheet submitLabel)
    await form.submit('Log Interaction');

    // Wait for the API call or a reasonable timeout
    await Promise.race([apiPromise.catch(() => {}), authedPage.waitForTimeout(5000)]);

    await waitForToast(authedPage, 'Interaction logged');
    await sheet.waitForClosed();

    // Verify interaction appears under Activity tab
    await detail.clickTab('Activity');
    await expect(authedPage.getByText('Quarterly check-in call', { exact: false })).toBeVisible({
      timeout: 8000,
    });

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });

  // -- 9. Edit donor ----------------------------------------------------------

  test('edits donor info from the detail page', async ({ authedPage, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await authedPage.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    // Wait for the page to render
    await authedPage
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    const detail = new DonorDetailPage(authedPage);
    const sheet = await detail.openEditSheet();
    const form = new FormHelper(authedPage, sheet.sheet);

    const updatedNotes = `Updated note: ${faker.lorem.sentence()}`;
    await form.fill('Notes', updatedNotes);

    const apiPromise = waitForAPI(authedPage, `/api/contacts/${created.id}`, 'PATCH');
    // Submit button text is "Save Changes" (from EntityFormSheet submitLabel when editing)
    await form.submit('Save Changes');
    await apiPromise;

    // Toast confirms update -- format is "{firstName} {lastName} updated"
    await waitForToast(authedPage, `${donor.firstName} ${donor.lastName} updated`);
    await sheet.waitForClosed();

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });

  // -- 10. Delete donor -------------------------------------------------------

  test('deletes a donor and verifies removal from the list', async ({ authedPage, apiContext }) => {
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    await authedPage.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    // Wait for page to render
    await authedPage
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    const detail = new DonorDetailPage(authedPage);
    await detail.deleteDonor();

    // After deletion, should redirect back to donors list
    await expect(authedPage).toHaveURL(/\/dashboard\/donors$/, { timeout: 15_000 });

    // Donor should no longer appear
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.search(donor.lastName);
    await authedPage.waitForTimeout(600);
    // Either 0 rows or the specific name is not present
    const nameEl = authedPage.getByText(`${donor.firstName} ${donor.lastName}`, { exact: false });
    await expect(nameEl).toHaveCount(0, { timeout: 5000 });
  });

  // -- 11. Empty state -- gibberish search ------------------------------------

  test('shows empty state when search matches nothing', async ({ authedPage }) => {
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Use a search string extremely unlikely to match anything
    await donorsPage.search('zzz_no_match_xqzk9' + faker.string.alphanumeric(10));

    const table = new DataTablePage(authedPage);

    // Either zero rows in tbody or an explicit empty state element
    const rowCount = await table.rows.count();
    if (rowCount === 0) {
      expect(rowCount).toBe(0);
    } else {
      // Empty state cell spanning all columns
      const emptyText = authedPage.getByText(/no donors|no results|nothing found/i);
      await expect(emptyText).toBeVisible({ timeout: 5000 });
    }
  });

  // -- 12. Pagination controls ------------------------------------------------

  test('pagination controls are present when multiple pages of data exist', async ({
    authedPage,
  }) => {
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Check if there are enough rows to trigger pagination (pageSize = 10)
    const rowCount = await donorsPage.getRowCount();
    const nextButton = authedPage.getByRole('button', { name: /next/i });
    const prevButton = authedPage.getByRole('button', { name: /prev(ious)?/i });

    if (rowCount >= 10) {
      // Pagination footer should be visible
      await expect(nextButton.or(prevButton).first()).toBeVisible({ timeout: 5000 });

      // Navigate to next page if available
      if (await nextButton.isEnabled()) {
        await nextButton.click();
        await authedPage.waitForTimeout(400);

        const newCount = await donorsPage.getRowCount();
        expect(newCount).toBeGreaterThanOrEqual(1);

        // Prev button should now be enabled
        await expect(prevButton).toBeEnabled({ timeout: 3000 });
      }
    } else {
      // Not enough data; just assert pagination is either hidden or disabled
      const paginationVisible = await nextButton.isVisible();
      if (paginationVisible) {
        await expect(nextButton).toBeDisabled();
      }
    }
  });

  // -- 13. Preset saved views render ------------------------------------------

  test('preset saved views are displayed and clickable', async ({ authedPage }) => {
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Actual preset view names from DONOR_PRESET_VIEWS
    const presets = ['At Risk', 'Top Donors', 'Prospects', 'Growing Donors', 'High Engagement'];

    for (const preset of presets) {
      const viewBtn = authedPage.getByRole('button', { name: preset });
      await expect(viewBtn).toBeVisible({ timeout: 5000 });
    }

    // Click "At Risk" and verify page doesn't crash
    await authedPage.getByRole('button', { name: 'At Risk' }).click();
    await authedPage.waitForTimeout(400);

    // Table is still rendered after applying the view
    const table = new DataTablePage(authedPage);
    await expect(table.table).toBeVisible();

    // Reset to all donors by clicking "At Risk" again (toggle off)
    await authedPage.getByRole('button', { name: 'At Risk' }).click();
  });

  // -- 14. No console errors throughout session -------------------------------

  test('no console errors across key donor flows', async ({ authedPage, apiContext }) => {
    const consoleErrors = collectConsoleErrors(authedPage);
    const donor = makeDonor();
    const created = await createDonorViaAPI(apiContext, donor);

    // Visit list page
    const donorsPage = new DonorsListPage(authedPage);
    await donorsPage.goto();

    // Visit detail page
    await authedPage.goto(`/dashboard/donors/${created.id}`, { timeout: 60_000 });
    await authedPage.waitForLoadState('domcontentloaded');
    // Wait for detail page to render
    await authedPage
      .getByText(donor.firstName, { exact: false })
      .waitFor({ state: 'visible', timeout: 15_000 });

    // Click through tabs (actual tab names: Donations, Activity, Tasks, History)
    const detail = new DonorDetailPage(authedPage);
    await detail.clickTab('Activity');
    await detail.clickTab('Tasks');
    await detail.clickTab('History');
    await detail.clickTab('Donations');

    // Filter out known React dev-mode non-critical warnings and hydration
    const realErrors = consoleErrors.filter(
      (e) =>
        !e.includes('Warning:') &&
        !e.includes('hydrat') &&
        !e.includes('ReactDOM.render') &&
        !e.includes('act(')
    );

    expect(realErrors).toHaveLength(0);

    // Cleanup
    await deleteDonorViaAPI(apiContext, created.id);
  });
});
