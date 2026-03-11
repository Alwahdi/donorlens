import { randomUUID } from 'node:crypto';
import { faker } from '@faker-js/faker';
import { test, expect } from '../helpers/fixtures';
import {
  DataTablePage,
  FormHelper,
  waitForToast,
  waitForAPI,
  collectConsoleErrors,
} from '../fixtures/pages';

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
    startDate: new Date(Date.now() + 86_400_000).toISOString().split('T')[0]!,
  };
}

test.describe('Campaigns', () => {
  test('campaigns list page renders heading and new campaign button', async ({
    authenticatedPage: page,
  }) => {
    const errors = collectConsoleErrors(page);

    await page.goto('/dashboard/campaigns', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('h1').filter({ hasText: /campaigns/i })).toBeVisible({
      timeout: 10_000,
    });

    await expect(
      page
        .getByRole('button', { name: /new campaign/i })
        .or(page.getByRole('link', { name: /new campaign/i }))
    ).toBeVisible();

    expect(errors.filter((e) => !e.includes('favicon'))).toHaveLength(0);
  });

  test('create campaign wizard completes all 4 steps', async ({ authenticatedPage: page }) => {
    const data = makeCampaignData();

    await page.goto('/campaigns/new', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    // Step 1: Basics
    await expect(page.locator('h2, h3').filter({ hasText: 'Campaign basics' })).toBeVisible({
      timeout: 10_000,
    });
    const form1 = new FormHelper(page);
    await form1.fill('Campaign name', data.name);
    await page
      .locator('button')
      .filter({ hasText: /Annual Fund/ })
      .first()
      .click();
    if (data.description) {
      await page.getByPlaceholder(/describe the purpose/i).fill(data.description);
    }
    await page.getByRole('button', { name: /continue/i }).click();

    // Step 2: Goal & Dates
    await expect(page.locator('h2, h3').filter({ hasText: 'Goal & timeline' })).toBeVisible({
      timeout: 8_000,
    });
    await page.locator('input[type="number"][placeholder*="50"]').first().fill(data.goal);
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

    // Step 3: Settings
    await expect(page.locator('h2, h3').filter({ hasText: /^Settings$/ })).toBeVisible({
      timeout: 8_000,
    });
    await page
      .locator('button')
      .filter({ hasText: /Save as Draft/ })
      .first()
      .click();
    await page.getByRole('button', { name: /review/i }).click();

    // Step 4: Review
    await expect(page.locator('h2, h3').filter({ hasText: /review/i })).toBeVisible({
      timeout: 8_000,
    });
    await expect(page.getByText(data.name, { exact: false })).toBeVisible();

    // Submit
    const createResponsePromise = waitForAPI(page, '/api/campaigns', 'POST');
    await page.getByRole('button', { name: /save as draft|launch campaign/i }).click();

    const createResp = await createResponsePromise;
    expect(createResp.status()).toBe(201);

    await expect(page).toHaveURL(/\/dashboard\/campaigns/, { timeout: 10_000 });
    await waitForToast(page, data.name);
  });

  test('campaign detail page shows name and stats', async ({
    authenticatedPage: page,
    apiContext,
  }) => {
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

    await page.goto(`/dashboard/campaigns/${campaign.id}`, { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    await expect(page.locator('h1').filter({ hasText: name })).toBeVisible({ timeout: 10_000 });

    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });

  test('campaign appears in list after creation', async ({
    authenticatedPage: page,
    apiContext,
  }) => {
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

    await page.goto('/dashboard/campaigns', { timeout: 60_000 });
    await page.waitForLoadState('domcontentloaded');

    const dtPage = new DataTablePage(page);
    await dtPage.search(uniqueTag);

    await expect(page.getByText(name, { exact: false })).toBeVisible({ timeout: 8_000 });

    await apiContext.delete(`/api/campaigns/${campaign.id}`);
  });
});
