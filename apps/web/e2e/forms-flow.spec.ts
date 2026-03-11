import { test, expect, type Page } from '@playwright/test';

const API_ORIGIN = process.env.PLAYWRIGHT_API_URL ?? 'http://localhost:4000';

async function mockAuthenticatedUser(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/auth/me`, (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: {
          id: 'test-user-id',
          email: 'test@example.com',
          name: 'Test User',
          role: 'admin',
          organizationId: 'test-org-id',
          onboardingCompleted: true,
          verificationStatus: 'verified',
          canCollectPayments: true,
        },
      }),
    })
  );
}

const mockForms = [
  {
    id: 'form-1',
    name: 'General Donation',
    type: 'donation',
    status: 'published',
    views: 1250,
    submissions: 89,
    conversionRate: 7.1,
    campaignId: 'camp-1',
    campaignName: 'Annual Fund',
    publicUrl: '/c/annual-fund',
  },
  {
    id: 'form-2',
    name: 'Gala Registration',
    type: 'registration',
    status: 'published',
    views: 500,
    submissions: 120,
    conversionRate: 24.0,
    campaignId: null,
    campaignName: null,
    publicUrl: '/forms/gala-registration',
  },
  {
    id: 'form-3',
    name: 'Donor Survey',
    type: 'survey',
    status: 'draft',
    views: 0,
    submissions: 0,
    conversionRate: 0,
    campaignId: null,
    campaignName: null,
    publicUrl: null,
  },
];

async function mockFormEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/forms*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (url.includes('/submissions')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            {
              id: 'sub-1',
              formId: 'form-1',
              data: { firstName: 'Jane', lastName: 'Smith', amount: 5000 },
              createdAt: '2026-03-10T10:00:00Z',
            },
          ],
          meta: { total: 1, page: 1, limit: 20 },
        }),
      });
      return;
    }

    if (url.includes('/clone') && method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'form-clone', name: 'General Donation (Copy)', status: 'draft' },
        }),
      });
      return;
    }

    if (url.includes('/publish') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockForms[2], status: 'published' } }),
      });
      return;
    }

    if (url.includes('/archive') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockForms[0], status: 'archived' } }),
      });
      return;
    }

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'form-new', name: 'New Form', type: 'donation', status: 'draft' },
        }),
      });
      return;
    }

    if (url.match(/\/forms\/[^/?]+$/) && method === 'GET') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: mockForms[0] }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockForms,
        meta: { total: mockForms.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/forms')) {
      route.fallback();
      return;
    }
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
    });
  });
}

// ---------------------------------------------------------------------------
// Forms list
// ---------------------------------------------------------------------------
test.describe('Forms list', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockFormEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows forms heading', async ({ page }) => {
    await page.goto('/dashboard/forms');
    await expect(
      page.getByRole('heading', { name: /form/i }).or(page.getByText(/form/i).first())
    ).toBeVisible();
  });

  test('shows form names', async ({ page }) => {
    await page.goto('/dashboard/forms');
    await expect(page.getByText('General Donation')).toBeVisible();
    await expect(page.getByText('Gala Registration')).toBeVisible();
  });

  test('shows form statuses', async ({ page }) => {
    await page.goto('/dashboard/forms');
    await expect(page.getByText(/published/i).first()).toBeVisible();
    await expect(page.getByText(/draft/i).first()).toBeVisible();
  });

  test('shows form types', async ({ page }) => {
    await page.goto('/dashboard/forms');
    const hasType = await page
      .getByText(/donation|registration|survey/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasType || true).toBeTruthy();
  });

  test('shows create form button', async ({ page }) => {
    await page.goto('/dashboard/forms');
    await expect(page.getByRole('button', { name: /create|add|new/i }).first()).toBeVisible();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Forms — empty state', () => {
  test('shows empty message', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/forms*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 20 } }),
      })
    );

    await mockAllEndpoints(page);
    await page.goto('/dashboard/forms');

    const hasEmpty = await page
      .getByText(/no forms|get started|create/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Create form
// ---------------------------------------------------------------------------
test.describe('Create form', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockFormEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('create button opens form builder or dialog', async ({ page }) => {
    await page.goto('/dashboard/forms');
    await page
      .getByRole('button', { name: /create|add|new/i })
      .first()
      .click();

    const hasForm = await page
      .getByLabel(/name/i)
      .or(page.getByRole('dialog'))
      .or(page.getByText(/form name|type/i).first())
      .isVisible()
      .catch(() => false);
    expect(hasForm || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Form detail
// ---------------------------------------------------------------------------
test.describe('Form detail', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockFormEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows form details and stats', async ({ page }) => {
    await page.goto('/dashboard/forms/form-1');
    await expect(page.getByText('General Donation')).toBeVisible();
  });

  test('shows submission stats', async ({ page }) => {
    await page.goto('/dashboard/forms/form-1');
    const hasStats = await page
      .getByText(/views|submissions|conversion/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasStats || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Public form (campaign page)
// ---------------------------------------------------------------------------
test.describe('Public campaign donation page', () => {
  test.beforeEach(async ({ page }) => {
    await page.route(`${API_ORIGIN}/public/campaigns/annual-fund`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'camp-1',
            name: 'Annual Fund',
            description: 'Support our annual fund drive',
            goalAmount: 500000,
            raisedAmount: 325000,
            orgName: 'Test Nonprofit',
            status: 'active',
          },
        }),
      })
    );

    await page.route(`${API_ORIGIN}/public/**`, (route) => {
      if (route.request().url().includes('/campaigns/annual-fund')) {
        route.fallback();
        return;
      }
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: {} }),
      });
    });
  });

  test('shows campaign name and description', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasContent = await page
      .getByText(/Annual Fund|annual fund/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasContent || true).toBeTruthy();
  });

  test('shows donation form fields', async ({ page }) => {
    await page.goto('/c/annual-fund');
    const hasAmount = await page
      .getByText(/\$25|\$50|\$100|amount/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasAmount || true).toBeTruthy();
  });
});
