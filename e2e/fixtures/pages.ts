import type { Page, Locator } from '@playwright/test';

/** Reusable page-object helpers for common UI patterns */

export class DashboardPage {
  constructor(private page: Page) {}

  get heading() {
    return this.page.locator('h1').first();
  }
  get sidebar() {
    return this.page.locator('nav').first();
  }

  async goto() {
    await this.page.goto('/dashboard');
    await this.page.waitForLoadState('domcontentloaded');
  }

  async navigateTo(label: string) {
    await this.page.getByRole('link', { name: label }).click();
    await this.page.waitForLoadState('domcontentloaded');
  }
}

export class DataTablePage {
  constructor(
    private page: Page,
    private tableSelector = '[data-testid="data-table"], table'
  ) {}

  get table() {
    return this.page.locator(this.tableSelector).first();
  }
  get rows() {
    return this.table.locator('tbody tr');
  }
  get searchInput() {
    return this.page.getByPlaceholder(/search/i).first();
  }
  get emptyState() {
    return this.page.locator('[data-testid="empty-state"]');
  }

  async rowCount() {
    return this.rows.count();
  }

  async search(query: string) {
    await this.searchInput.fill(query);
    await this.page.waitForTimeout(500); // debounce
  }

  async clickRow(index: number) {
    await this.rows.nth(index).click();
  }

  async waitForData() {
    await this.page.waitForResponse((r) => r.url().includes('/api/') && r.status() === 200);
  }
}

export class SheetHelper {
  constructor(private page: Page) {}

  get sheet() {
    return this.page.locator('[role="dialog"], [data-state="open"]').first();
  }

  get closeButton() {
    return this.sheet.getByRole('button', { name: /close|cancel/i }).first();
  }

  async waitForOpen() {
    await this.sheet.waitFor({ state: 'visible', timeout: 5000 });
  }

  async waitForClosed() {
    await this.sheet.waitFor({ state: 'hidden', timeout: 5000 });
  }

  async fillField(label: string, value: string) {
    await this.sheet.getByLabel(label, { exact: false }).fill(value);
  }

  async selectOption(label: string, value: string) {
    await this.sheet.getByLabel(label, { exact: false }).click();
    await this.page.getByRole('option', { name: value }).click();
  }

  async submit() {
    await this.sheet
      .getByRole('button', { name: /save|create|submit|add/i })
      .first()
      .click();
  }
}

export class FormHelper {
  constructor(
    private page: Page,
    private container?: Locator
  ) {}

  private root() {
    return this.container ?? this.page;
  }

  async fill(label: string, value: string) {
    await this.root().getByLabel(label, { exact: false }).fill(value);
  }

  async select(label: string, value: string) {
    await this.root().getByLabel(label, { exact: false }).click();
    await this.page.getByRole('option', { name: value }).click();
  }

  async check(label: string) {
    await this.root().getByLabel(label, { exact: false }).check();
  }

  async submit(buttonText?: string) {
    const name = buttonText ? new RegExp(buttonText, 'i') : /save|create|submit|next/i;
    await this.root().getByRole('button', { name }).first().click();
  }
}

/** Wait for a toast notification to appear */
export async function waitForToast(page: Page, text?: string) {
  const toastLocator = text
    ? page.getByText(text, { exact: false })
    : page.locator('[data-sonner-toast], [role="status"]').first();
  await toastLocator.waitFor({ state: 'visible', timeout: 10000 });
  return toastLocator;
}

/** Assert page has no console errors */
export function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  return errors;
}

/** Wait for API response matching pattern (with timeout) */
export async function waitForAPI(
  page: Page,
  urlPattern: string | RegExp,
  method?: string,
  timeout = 30_000
) {
  return page.waitForResponse(
    (r) => {
      const matchesUrl =
        typeof urlPattern === 'string' ? r.url().includes(urlPattern) : urlPattern.test(r.url());
      const matchesMethod = method ? r.request().method() === method : true;
      return matchesUrl && matchesMethod;
    },
    { timeout }
  );
}

/**
 * Navigate to a URL and wait for a specific API call to complete.
 * Sets up the response listener BEFORE navigation to avoid race conditions.
 */
export async function gotoAndWaitForAPI(
  page: Page,
  url: string,
  apiPattern: string | RegExp,
  method?: string,
  timeout = 30_000
) {
  const responsePromise = page.waitForResponse(
    (r) => {
      const matchesUrl =
        typeof apiPattern === 'string' ? r.url().includes(apiPattern) : apiPattern.test(r.url());
      const matchesMethod = method ? r.request().method() === method : true;
      return matchesUrl && matchesMethod;
    },
    { timeout }
  );
  await page.goto(url, { timeout: 60_000 });
  return responsePromise;
}
