import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WCAG_TAGS = ['wcag2a', 'wcag2aa'];

function filterCritical(violations: any[]) {
  return violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
}

test.describe('Accessibility', () => {
  test('landing page has no critical a11y violations', async ({ page }) => {
    await page.goto('/');
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(filterCritical(results.violations)).toEqual([]);
  });

  test('login page has no critical a11y violations', async ({ page }) => {
    await page.goto('/login');
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(filterCritical(results.violations)).toEqual([]);
  });

  test('register page has no critical a11y violations', async ({ page }) => {
    await page.goto('/register');
    const results = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze();
    expect(filterCritical(results.violations)).toEqual([]);
  });

  test('dashboard has skip-to-content link', async ({ page }) => {
    await page.goto('/dashboard');
    const skipLink = page.locator('a[href="#main-content"]');
    await expect(skipLink).toBeAttached();
    const mainContent = page.locator('#main-content');
    await expect(mainContent).toBeAttached();
  });

  test('dashboard has no critical a11y violations', async ({ page }) => {
    await page.goto('/dashboard');
    const results = await new AxeBuilder({ page })
      .withTags(WCAG_TAGS)
      .exclude('.dot-grid-bg') // decorative background
      .analyze();
    expect(filterCritical(results.violations)).toEqual([]);
  });
});
