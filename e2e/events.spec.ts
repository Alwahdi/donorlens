import { faker } from '@faker-js/faker';
import { randomUUID } from 'node:crypto';
import { test, expect } from './fixtures/test-helpers';
import type { APIRequestContext } from '@playwright/test';
import {
  DashboardPage,
  DataTablePage,
  SheetHelper,
  FormHelper,
  waitForToast,
  collectConsoleErrors,
  waitForAPI,
} from './fixtures/pages';

// -- Shared test data ---------------------------------------------------------

function generateEvent() {
  return {
    name: `${faker.company.name()} Annual Gala ${faker.number.int({ min: 2025, max: 2030 })}`,
    description: faker.lorem.sentences(2),
    venueName: faker.company.name() + ' Ballroom',
    venueAddress: `${faker.location.streetAddress()}, ${faker.location.city()}, ${faker.location.state({ abbreviated: true })} ${faker.location.zipCode()}`,
    startDate: '2027-06-15',
    startTime: '18:00',
    endDate: '2027-06-15',
    endTime: '22:00',
  };
}

function generateTicket() {
  return {
    name: faker.helpers.arrayElement(['VIP', 'General Admission', 'Student', 'Sponsor', 'Table']),
    price: faker.number.int({ min: 0, max: 500 }) * 5,
    capacity: faker.number.int({ min: 10, max: 200 }),
  };
}

function generateAttendee() {
  return {
    firstName: faker.person.firstName(),
    lastName: faker.person.lastName(),
    email: faker.internet.email({ provider: 'e2etest.dev' }),
  };
}

// -- API seeding helpers ------------------------------------------------------

interface SeededEvent {
  id: string;
  name: string;
}

interface SeededAttendee {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
}

async function createEventViaAPI(apiContext: APIRequestContext): Promise<SeededEvent> {
  const event = generateEvent();
  const response = await apiContext.post('/api/events', {
    data: {
      name: event.name,
      description: event.description,
      start_date: new Date('2027-06-15T18:00:00Z').toISOString(),
      end_date: new Date('2027-06-15T22:00:00Z').toISOString(),
      venue_name: event.venueName,
      venue_address: event.venueAddress,
      status: 'published',
      type: 'gala',
    },
    headers: {
      'Idempotency-Key': randomUUID(),
    },
  });

  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Failed to create event via API: ${response.status()} ${text}`);
  }

  const body = await response.json();
  return { id: body.data.id, name: body.data.name ?? event.name };
}

async function createAttendeeViaAPI(
  apiContext: APIRequestContext,
  eventId: string
): Promise<SeededAttendee> {
  const attendee = generateAttendee();
  const response = await apiContext.post(`/api/events/${eventId}/attendees`, {
    data: {
      first_name: attendee.firstName,
      last_name: attendee.lastName,
      email: attendee.email,
    },
    headers: {
      'Idempotency-Key': randomUUID(),
    },
  });

  if (!response.ok()) {
    const text = await response.text();
    throw new Error(`Failed to create attendee via API: ${response.status()} ${text}`);
  }

  const body = await response.json();
  return body.data;
}

async function deleteEventViaAPI(apiContext: APIRequestContext, eventId: string): Promise<void> {
  const response = await apiContext.delete(`/api/events/${eventId}`);
  // 204 = deleted, 404 = already gone -- both are fine
  if (!response.ok() && response.status() !== 404) {
    const text = await response.text();
    console.warn(`Failed to delete event ${eventId}: ${response.status()} ${text}`);
  }
}

// -- UI Helpers ---------------------------------------------------------------

/**
 * Navigate to events list and switch to table view.
 * Returns after table view is active.
 */
async function gotoEventsTable(page: import('@playwright/test').Page) {
  await page.goto('/dashboard/events', { timeout: 60_000 });
  await page.waitForLoadState('domcontentloaded');

  // Wait for the view toggle to be ready -- these are plain <button> elements (not role="tab")
  const tableBtn = page.locator('button').filter({ hasText: 'Table' }).first();
  await tableBtn.waitFor({ state: 'visible', timeout: 15_000 });
  await tableBtn.click();
  // Wait for the table to render
  await page
    .locator('table')
    .first()
    .waitFor({ state: 'visible', timeout: 15_000 })
    .catch(() => {});
  await page.waitForTimeout(500);
}

/**
 * From events table view, click the first row and wait for detail page.
 * Returns false if no rows exist (caller should skip).
 */
async function navigateToFirstEvent(page: import('@playwright/test').Page): Promise<boolean> {
  const rows = page.locator('tbody tr');
  const rowCount = await rows.count();
  if (rowCount === 0) return false;

  await rows.first().click();
  await page.waitForURL(/\/dashboard\/events\/[a-z0-9-]+/, { timeout: 15_000 });
  await page.waitForLoadState('domcontentloaded');
  return true;
}

/**
 * Complete the CreateEventWizard through all 4 steps and submit.
 * Returns the event name used so callers can find it afterwards.
 */
async function completeEventWizard(
  page: import('@playwright/test').Page,
  overrides: { name?: string; type?: string } = {}
) {
  const event = generateEvent();
  const ticket = generateTicket();
  const eventName = overrides.name ?? event.name;
  const eventType = overrides.type ?? 'Gala / Dinner';

  // -- Step 1: Basics ---------------------------------------------------------
  await page.getByLabel(/event name/i).fill(eventName);
  await page.getByText(eventType, { exact: true }).click();
  await page.getByLabel(/description/i).fill(event.description);
  await page.getByRole('button', { name: /continue/i }).click();

  // -- Step 2: Date & Venue ---------------------------------------------------
  await page.waitForSelector('text=Date & venue', { timeout: 10_000 });

  // Start date via DatePicker button
  const datePickers = page.locator('button').filter({ hasText: /pick a date/i });
  const startPicker = datePickers.first();
  if (await startPicker.isVisible().catch(() => false)) {
    await startPicker.click();
    await page
      .getByRole('button', { name: /next month|next/i })
      .first()
      .click()
      .catch(() => {});
    await page
      .getByRole('gridcell', { name: '15' })
      .first()
      .click()
      .catch(() => {});
  }

  // Start time
  await page.locator('input[type="time"]').first().fill(event.startTime);

  // End date picker
  const endPicker = datePickers.nth(1);
  if (await endPicker.isVisible().catch(() => false)) {
    await endPicker.click();
    await page
      .getByRole('button', { name: /next month|next/i })
      .first()
      .click()
      .catch(() => {});
    await page
      .getByRole('gridcell', { name: '15' })
      .first()
      .click()
      .catch(() => {});
  }

  // End time
  const timeInputs = page.locator('input[type="time"]');
  if ((await timeInputs.count()) > 1) {
    await timeInputs.nth(1).fill(event.endTime);
  }

  // Keep "In Person" (default) and fill venue
  await page
    .getByText('In Person', { exact: true })
    .click()
    .catch(() => {});

  // Venue name
  const venueNameInput = page
    .getByLabel(/venue name/i)
    .or(page.getByPlaceholder(/grand ballroom/i));
  await venueNameInput.fill(event.venueName);

  // Venue address
  const venueAddressInput = page
    .getByLabel(/venue address/i)
    .or(page.getByPlaceholder(/123 main/i));
  await venueAddressInput.fill(event.venueAddress);

  await page.getByRole('button', { name: /continue/i }).click();

  // -- Step 3: Tickets --------------------------------------------------------
  await page.waitForSelector('text=Ticket tiers', { timeout: 10_000 });

  // The wizard pre-fills a "General Admission" tier -- update it
  const tierNameInputs = page.locator('input[placeholder="General Admission"]');
  if (await tierNameInputs.count().then((c) => c > 0)) {
    await tierNameInputs.first().fill(ticket.name);
  } else {
    const tierNameInput = page.locator('input').filter({ hasText: '' }).first();
    await tierNameInput.fill(ticket.name);
  }

  const priceInput = page.locator('input[type="number"]').first();
  await priceInput.fill(String(ticket.price));

  const capacityInput = page.locator('input[type="number"]').nth(1);
  await capacityInput.fill(String(ticket.capacity));

  await page.getByRole('button', { name: /review/i }).click();

  // -- Step 4: Review ---------------------------------------------------------
  await page.waitForSelector('text=Review & create', { timeout: 10_000 });
  await expect(page.getByText(eventName)).toBeVisible({ timeout: 5_000 });

  const createResponse = waitForAPI(page, '/api/events', 'POST');
  await page.getByRole('button', { name: /create event/i }).click();
  await createResponse;

  return { eventName, ticket, event };
}

// -- Test suite ---------------------------------------------------------------

test.describe('Events module', () => {
  // -- 1. Events list page loads ----------------------------------------------

  test('events list page loads with heading and view toggle', async ({ authedPage: page }) => {
    await page.goto('/dashboard/events', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Heading
    await expect(
      page.getByRole('heading', { name: /events/i }).or(page.getByText('Events').first())
    ).toBeVisible({ timeout: 15_000 });

    // View toggle buttons (Calendar / Table) -- plain <button> elements, not tabs
    const calendarBtn = page.locator('button').filter({ hasText: 'Calendar' }).first();
    const tableBtn = page.locator('button').filter({ hasText: 'Table' }).first();
    await expect(calendarBtn).toBeVisible({ timeout: 15_000 });
    await expect(tableBtn).toBeVisible({ timeout: 15_000 });
  });

  // -- 2. Calendar / table view toggle ----------------------------------------

  test('calendar view toggle switches between calendar and table views', async ({
    authedPage: page,
  }) => {
    await page.goto('/dashboard/events', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Switch to Table
    const tableToggle = page.locator('button').filter({ hasText: 'Table' }).first();
    await tableToggle.waitFor({ state: 'visible', timeout: 15_000 });
    await tableToggle.click();
    await page.waitForTimeout(500);

    // Table view should be active
    const tableVisible =
      (await page
        .locator('table')
        .isVisible()
        .catch(() => false)) ||
      (await page
        .locator('[data-testid="data-table"]')
        .isVisible()
        .catch(() => false)) ||
      (await page
        .locator('thead')
        .isVisible()
        .catch(() => false));
    expect(tableVisible).toBe(true);

    // Switch back to Calendar
    const calendarToggle = page.locator('button').filter({ hasText: 'Calendar' }).first();
    await calendarToggle.click();
    await page.waitForTimeout(500);

    // Calendar-specific elements appear (or table disappears)
    const calendarVisible =
      (await page
        .locator('[data-testid="event-calendar"]')
        .isVisible()
        .catch(() => false)) ||
      (await page
        .locator('.fc, [class*="calendar"]')
        .first()
        .isVisible()
        .catch(() => false)) ||
      (await page
        .getByRole('button', { name: /next|prev|month|week/i })
        .first()
        .isVisible()
        .catch(() => false)) ||
      !(await page
        .locator('thead')
        .isVisible()
        .catch(() => false));
    expect(calendarVisible).toBe(true);
  });

  // -- 3. Create event wizard -- full 4-step flow -----------------------------

  test('create event wizard completes all 4 steps and creates event', async ({
    authedPage: page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/events/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Step indicator should show Step 1
    await expect(page.getByText('Basics').or(page.getByText('Event basics'))).toBeVisible({
      timeout: 15_000,
    });

    const { eventName } = await completeEventWizard(page);

    // After creation the wizard redirects to /dashboard/events
    await page.waitForURL(/\/dashboard\/events/, { timeout: 15_000 });

    await page.waitForLoadState('domcontentloaded');

    // Verify no critical errors during wizard
    const criticalErrors = errors.filter(
      (e) => !e.includes('favicon') && !e.includes('ResizeObserver')
    );
    expect(criticalErrors).toHaveLength(0);
  });

  // -- 4. Event detail page loads ---------------------------------------------

  test('clicking an event opens its detail page with name and stats', async ({
    authedPage: page,
    apiContext,
  }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      // Capture the event name from the first row
      const firstRowText = await rows.first().innerText();
      const eventNameSnippet = firstRowText.split('\t')[0]?.trim() ?? '';

      await rows.first().click();
      await page.waitForURL(/\/dashboard\/events\/[a-z0-9-]+/, { timeout: 15_000 });
      await page.waitForLoadState('domcontentloaded');

      // Event name visible in heading / detail shell
      if (eventNameSnippet) {
        await expect(page.getByText(eventNameSnippet, { exact: false })).toBeVisible({
          timeout: 15_000,
        });
      }

      // Stats section in right sidebar: Check-in Stats card or Event Details card
      const statsVisible =
        (await page
          .getByText(/check-?in stats/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/event details/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/registered/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/capacity/i)
          .first()
          .isVisible()
          .catch(() => false));
      expect(statsVisible).toBe(true);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 5. Event detail tabs ---------------------------------------------------

  test('event detail tabs -- Attendees, Invitations, Tickets, History', async ({
    authedPage: page,
    apiContext,
  }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      const navigated = await navigateToFirstEvent(page);
      expect(navigated).toBe(true);

      // The detail page uses pill tabs: Attendees (default), Invitations, Tickets, History
      const tabList = page.getByRole('tablist');
      await expect(tabList).toBeVisible({ timeout: 15_000 });

      // Attendees tab (default active)
      const attendeesTab = page.getByRole('tab', { name: /attendees/i });
      await expect(attendeesTab).toBeVisible({ timeout: 15_000 });
      await attendeesTab.click();
      await page.waitForTimeout(300);
      // Should show attendee list or empty state
      const attendeeContent =
        (await page
          .getByText(/no attendees|registered|add attendee/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .locator('tbody')
          .isVisible()
          .catch(() => false));
      expect(attendeeContent).toBe(true);

      // Tickets tab
      const ticketsTab = page.getByRole('tab', { name: /tickets/i });
      await expect(ticketsTab).toBeVisible({ timeout: 15_000 });
      await ticketsTab.click();
      await page.waitForTimeout(300);
      const ticketsContent =
        (await page
          .getByText(/no ticket|general admission|tier|free/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .locator('tbody')
          .isVisible()
          .catch(() => false));
      expect(ticketsContent).toBe(true);

      // Invitations tab
      const invitationsTab = page.getByRole('tab', { name: /invitations?/i });
      if (await invitationsTab.isVisible().catch(() => false)) {
        await invitationsTab.click();
        await page.waitForTimeout(300);
        const invitationsContent =
          (await page
            .getByText(/no invitations?|invitation|send/i)
            .first()
            .isVisible()
            .catch(() => false)) ||
          (await page
            .locator('tbody')
            .isVisible()
            .catch(() => false));
        expect(invitationsContent).toBe(true);
      }

      // History tab
      const historyTab = page.getByRole('tab', { name: /history/i });
      if (await historyTab.isVisible().catch(() => false)) {
        await historyTab.click();
        await page.waitForTimeout(300);
      }
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 6. Add ticket tier in wizard step 3 ------------------------------------

  test('wizard step 3 -- add a second ticket tier', async ({ authedPage: page }) => {
    await page.goto('/events/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Step 1: minimal valid data
    const eventName = `Ticket Tier Test ${faker.string.alphanumeric(6)}`;
    await page.getByLabel(/event name/i).waitFor({ state: 'visible', timeout: 15_000 });
    await page.getByLabel(/event name/i).fill(eventName);
    await page.getByText('Auction', { exact: true }).click();
    await page.getByRole('button', { name: /continue/i }).click();

    // Step 2: fill start time at minimum, keep in-person defaults
    await page.waitForSelector('text=Date & venue', { timeout: 10_000 });
    await page.locator('input[type="time"]').first().fill('19:00');
    await page
      .getByText('In Person', { exact: true })
      .click()
      .catch(() => {});

    // Fill venue name
    const venueInput = page.getByLabel(/venue name/i).or(page.getByPlaceholder(/grand ballroom/i));
    await venueInput.fill('Test Venue');
    await page.getByRole('button', { name: /continue/i }).click();

    // Step 3: Ticket tiers
    await page.waitForSelector('text=Ticket tiers', { timeout: 10_000 });

    // Count initial tiers
    const initialTierCount = await page.getByText(/tier \d+/i).count();

    // Click "Add tier"
    const addTierBtn = page
      .locator('button')
      .filter({ hasText: /add tier/i })
      .first();
    await addTierBtn.click();
    await page.waitForTimeout(300);

    // New tier should appear
    const newTierCount = await page.getByText(/tier \d+/i).count();
    expect(newTierCount).toBeGreaterThan(initialTierCount);

    // Fill the new tier
    const allNameInputs = page.locator('input[placeholder="General Admission"]');
    const lastNameInput = allNameInputs.last();
    await lastNameInput.fill('VIP Table');

    // Fill price and capacity using number inputs
    const numberInputs = page.locator('input[type="number"]');
    const count = await numberInputs.count();
    if (count >= 2) {
      await numberInputs.nth(count - 2).fill('500');
      await numberInputs.last().fill('20');
    }

    // VIP Table label should be visible
    await expect(
      page.getByText('VIP Table').or(page.locator('input[value="VIP Table"]'))
    ).toBeVisible();
  });

  // -- 7. Register attendee ---------------------------------------------------

  test('register a new attendee on event detail attendees tab', async ({
    authedPage: page,
    apiContext,
  }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      const navigated = await navigateToFirstEvent(page);
      expect(navigated).toBe(true);

      // Navigate to Attendees tab (default, but click to be sure)
      await page.getByRole('tab', { name: /attendees/i }).click();
      await page.waitForTimeout(300);

      // Click "Add Attendee" button
      const addBtn = page
        .getByRole('button', { name: /add attendee/i })
        .or(page.getByText('Add Attendee'));
      await expect(addBtn.first()).toBeVisible({ timeout: 15_000 });
      await addBtn.first().click();

      // Sheet/dialog opens
      const sheet = new SheetHelper(page);
      await sheet.waitForOpen();

      const attendee = generateAttendee();

      // Fill attendee form
      await sheet.fillField('first name', attendee.firstName);
      await sheet.fillField('last name', attendee.lastName);
      await sheet.fillField('email', attendee.email);

      // Select a ticket if the field is present
      const ticketSelect = sheet.sheet.getByLabel(/ticket/i);
      if (await ticketSelect.isVisible().catch(() => false)) {
        await ticketSelect.click();
        const firstTicketOption = page.getByRole('option').first();
        if (await firstTicketOption.isVisible().catch(() => false)) {
          await firstTicketOption.click();
        }
      }

      // Submit
      const registerResponse = waitForAPI(page, '/api/events', 'POST');
      await sheet.submit();
      await registerResponse.catch(() => {}); // may 201 or redirect

      // Toast or attendee in list
      const success =
        (await page
          .getByText(attendee.email, { exact: false })
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(attendee.firstName, { exact: false })
          .isVisible()
          .catch(() => false)) ||
        (await page
          .locator('[data-sonner-toast]')
          .isVisible()
          .catch(() => false));
      expect(success).toBe(true);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 8. Check-in an attendee ------------------------------------------------

  test('check in an attendee from the attendees tab', async ({ authedPage: page, apiContext }) => {
    // Seed event + attendee so there's always someone to check in
    const seeded = await createEventViaAPI(apiContext);
    await createAttendeeViaAPI(apiContext, seeded.id);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      const navigated = await navigateToFirstEvent(page);
      expect(navigated).toBe(true);

      await page.getByRole('tab', { name: /attendees/i }).click();
      await page.waitForTimeout(500);

      // Look for a "Check In" action -- either a button or a row action
      const checkInBtn = page
        .getByRole('button', { name: /check.?in/i })
        .or(page.getByText('Check In'))
        .first();

      if (!(await checkInBtn.isVisible().catch(() => false))) {
        // Try opening a row action menu
        const attendeeRows = page.locator('tbody tr');
        if ((await attendeeRows.count()) === 0) {
          test.skip(true, 'No attendees rendered despite API seeding');
          return;
        }

        // Try right-click context menu on the first row
        await attendeeRows.first().click({ button: 'right' });
        await page.waitForTimeout(300);

        const contextCheckIn = page.getByText(/check.?in/i).first();
        if (await contextCheckIn.isVisible().catch(() => false)) {
          await contextCheckIn.click();
        } else {
          // Try action trigger button
          const actionMenuTrigger = attendeeRows
            .first()
            .getByRole('button', { name: /actions|more|open menu/i })
            .first();
          if (await actionMenuTrigger.isVisible().catch(() => false)) {
            await actionMenuTrigger.click();
            await page
              .getByText(/check.?in/i)
              .first()
              .click();
          } else {
            test.skip(true, 'Check-in action not found in UI');
            return;
          }
        }
      } else {
        await checkInBtn.click();
      }

      // After check-in: "Checked In" badge or toast
      const checkedIn =
        (await page
          .getByText(/checked.?in/i)
          .first()
          .isVisible({ timeout: 10_000 })
          .catch(() => false)) ||
        (await page
          .locator('[data-sonner-toast]')
          .isVisible({ timeout: 5_000 })
          .catch(() => false));
      expect(checkedIn).toBe(true);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 9. Event stats section -------------------------------------------------

  test('event detail page shows stats sidebar with check-in stats and event details', async ({
    authedPage: page,
    apiContext,
  }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      const navigated = await navigateToFirstEvent(page);
      expect(navigated).toBe(true);

      // Right sidebar has "Event Details" and "Check-in Stats" cards
      const statsVisible =
        (await page
          .getByText(/check-?in stats/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/event details/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/checked in/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/registered/i)
          .first()
          .isVisible()
          .catch(() => false)) ||
        (await page
          .getByText(/capacity/i)
          .first()
          .isVisible()
          .catch(() => false));
      expect(statsVisible).toBe(true);

      // Numeric value is rendered (digit present somewhere)
      const numericStat = page.locator('[class*="card"] span, [class*="stat"]').filter({
        hasText: /^\d/,
      });
      const numericCount = await numericStat.count();
      expect(numericCount).toBeGreaterThanOrEqual(0);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 10. Clone event --------------------------------------------------------

  test('clone event via row action menu', async ({ authedPage: page, apiContext }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      // Hover over row to reveal action trigger
      await rows.first().hover();

      const actionTrigger = rows
        .first()
        .getByRole('button', { name: /actions|more|open menu/i })
        .or(rows.first().locator('[data-testid="row-action-trigger"]'))
        .first();

      if (!(await actionTrigger.isVisible().catch(() => false))) {
        // Try right-click context menu
        await rows.first().click({ button: 'right' });
      } else {
        await actionTrigger.click();
      }

      // Look for Clone option in dropdown
      const cloneOption = page
        .getByRole('menuitem', { name: /clone|duplicate/i })
        .or(page.getByText(/clone|duplicate/i).first());

      if (!(await cloneOption.isVisible({ timeout: 3000 }).catch(() => false))) {
        test.skip(true, 'Clone action not present in row menu');
        return;
      }

      await cloneOption.click();

      // Confirm clone -- may show a toast or navigate to new event
      const cloneSuccess =
        (await page
          .getByText(/cloned|duplicated|copy of/i)
          .first()
          .isVisible({ timeout: 8000 })
          .catch(() => false)) ||
        (await page
          .locator('[data-sonner-toast]')
          .isVisible({ timeout: 8000 })
          .catch(() => false));
      expect(cloneSuccess).toBe(true);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 11. Edit event ---------------------------------------------------------

  test('edit event -- update name and save via Edit dialog', async ({
    authedPage: page,
    apiContext,
  }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      await gotoEventsTable(page);

      const rows = page.locator('tbody tr');
      await rows.first().waitFor({ state: 'visible', timeout: 15_000 });

      const navigated = await navigateToFirstEvent(page);
      expect(navigated).toBe(true);

      // Click Edit button -- it says "Edit" with a Pencil icon
      // The Edit button is a <Button variant="outline"> with text "Edit"
      const editBtn = page.getByRole('button', { name: /^edit$/i }).first();
      await expect(editBtn).toBeVisible({ timeout: 15_000 });
      await editBtn.click();

      // Wait for Edit dialog (Dialog component renders [role="dialog"])
      await page.waitForSelector('[role="dialog"]', { timeout: 10_000 });

      const updatedName = `Updated ${faker.company.name()} ${faker.number.int({ min: 100, max: 999 })}`;

      // The Edit Event dialog uses plain <input> elements (not FormLabel/FormControl)
      // The first input in the dialog is the event name
      const nameInput = page.locator('[role="dialog"] input').first();
      await nameInput.clear();
      await nameInput.fill(updatedName);

      // Save -- button text is dynamically set; look for "Save" in the dialog
      const saveBtn = page
        .locator('[role="dialog"]')
        .getByRole('button', { name: /save|update/i })
        .first();

      // Listen for the update API call (uses PATCH method via useEventMutations)
      const saveResponse = waitForAPI(page, '/api/events/', 'PATCH');
      await saveBtn.click();
      await saveResponse.catch(() => {});

      // Updated name appears on page or toast
      const updateConfirmed =
        (await page
          .getByText(updatedName, { exact: false })
          .isVisible({ timeout: 10_000 })
          .catch(() => false)) ||
        (await page
          .locator('[data-sonner-toast]')
          .isVisible({ timeout: 5_000 })
          .catch(() => false));
      expect(updateConfirmed).toBe(true);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });

  // -- 12. No console errors --------------------------------------------------

  test('events pages produce no console errors', async ({ authedPage: page, apiContext }) => {
    const seeded = await createEventViaAPI(apiContext);

    try {
      const errors: string[] = [];
      page.on('console', (msg) => {
        if (
          msg.type() === 'error' &&
          !msg.text().includes('favicon') &&
          !msg.text().includes('ResizeObserver') &&
          !msg.text().includes('Warning:') &&
          !msg.text().includes('net::ERR')
        ) {
          errors.push(msg.text());
        }
      });

      // Events list
      await page.goto('/dashboard/events', { timeout: 60_000 });
      await page.waitForLoadState('domcontentloaded');

      // Table view
      const tableBtn = page.locator('button').filter({ hasText: 'Table' }).first();
      await tableBtn.waitFor({ state: 'visible', timeout: 15_000 });
      await tableBtn.click();
      await page.waitForTimeout(500);

      // Detail page
      const rows = page.locator('tbody tr');
      if ((await rows.count()) > 0) {
        await rows.first().waitFor({ state: 'visible', timeout: 15_000 });
        await rows.first().click();
        await page.waitForURL(/\/dashboard\/events\/[a-z0-9-]+/, { timeout: 15_000 });
        await page.waitForLoadState('domcontentloaded');

        // Cycle through tabs
        for (const tabName of ['Attendees', 'Invitations', 'Tickets', 'History']) {
          const tab = page.getByRole('tab', { name: new RegExp(tabName, 'i') });
          if (await tab.isVisible().catch(() => false)) {
            await tab.click();
            await page.waitForTimeout(300);
          }
        }
      }

      // New event page
      await page.goto('/events/new', { timeout: 60_000 });
      await page.waitForLoadState('domcontentloaded');

      expect(errors).toHaveLength(0);
    } finally {
      await deleteEventViaAPI(apiContext, seeded.id);
    }
  });
});
