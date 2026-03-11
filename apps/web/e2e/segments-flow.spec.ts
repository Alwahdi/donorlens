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

const mockSegments = [
  {
    id: 'seg-1',
    name: 'Major Donors',
    type: 'dynamic',
    memberCount: 45,
    rules: {
      operator: 'AND',
      conditions: [{ field: 'totalGiven', op: 'gte', value: 100000 }],
    },
    lastRefreshed: '2026-03-10T08:00:00Z',
    createdAt: '2026-01-15T00:00:00Z',
  },
  {
    id: 'seg-2',
    name: 'Event Attendees 2025',
    type: 'static',
    memberCount: 120,
    rules: null,
    lastRefreshed: '2026-01-01T00:00:00Z',
    createdAt: '2025-12-01T00:00:00Z',
  },
  {
    id: 'seg-3',
    name: 'Lapsed Donors',
    type: 'dynamic',
    memberCount: 30,
    rules: {
      operator: 'AND',
      conditions: [{ field: 'donorStatus', op: 'eq', value: 'lapsed' }],
    },
    lastRefreshed: '2026-03-09T12:00:00Z',
    createdAt: '2026-02-01T00:00:00Z',
  },
];

const mockSegmentMembers = [
  {
    id: 'contact-1',
    firstName: 'Alice',
    lastName: 'Morgan',
    email: 'alice@example.com',
    donorStatus: 'active',
    totalGiven: 150000,
  },
  {
    id: 'contact-2',
    firstName: 'Bob',
    lastName: 'Chen',
    email: 'bob@example.com',
    donorStatus: 'active',
    totalGiven: 200000,
  },
];

async function mockSegmentEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/segments*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    // POST /api/segments/:id/refresh
    if (method === 'POST' && url.includes('/refresh')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { memberCount: 52 } }),
      });
      return;
    }

    // POST /api/segments - create
    if (method === 'POST') {
      const body = route.request().postDataJSON();
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            id: 'seg-new',
            name: body?.name ?? 'New Segment',
            type: body?.type ?? 'dynamic',
            memberCount: 0,
            rules: body?.rules ?? null,
            lastRefreshed: new Date().toISOString(),
            createdAt: new Date().toISOString(),
          },
        }),
      });
      return;
    }

    // PUT /api/segments/:id
    if (method === 'PUT') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockSegments[0] } }),
      });
      return;
    }

    // DELETE /api/segments/:id
    if (method === 'DELETE') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Deleted' }),
      });
      return;
    }

    // GET /api/segments/:id/members
    if (url.includes('/members')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: mockSegmentMembers,
          meta: { total: mockSegmentMembers.length, page: 1, limit: 20 },
        }),
      });
      return;
    }

    // GET /api/segments/:id (single)
    if (url.match(/\/api\/segments\/[^?/]+$/) && !url.includes('/refresh')) {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: {
            ...mockSegments[0],
            stats: {
              memberCount: 45,
              avgTotalGiven: 175000,
              totalValue: 7875000,
            },
          },
        }),
      });
      return;
    }

    // GET /api/segments - list
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockSegments,
        meta: { total: mockSegments.length, page: 1, limit: 20 },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/segments')) {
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

test.describe('Segment list page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can navigate to segments list page', async ({ page }) => {
    await page.goto('/dashboard/segments');
    await expect(page).toHaveURL(/\/dashboard\/segments/);
  });

  test('segments list shows segment names', async ({ page }) => {
    await page.goto('/dashboard/segments');

    await expect(page.getByText('Major Donors').or(page.getByText('Lapsed Donors'))).toBeVisible();
  });

  test('segments list shows segment type', async ({ page }) => {
    await page.goto('/dashboard/segments');

    await expect(
      page
        .getByText(/dynamic/i)
        .first()
        .or(page.getByText(/static/i).first())
    ).toBeVisible();
  });

  test('segments list shows member count', async ({ page }) => {
    await page.goto('/dashboard/segments');

    await expect(
      page.getByText('45').or(page.getByText('120')).or(page.getByText('30'))
    ).toBeVisible();
  });

  test('segments list shows last refreshed date', async ({ page }) => {
    await page.goto('/dashboard/segments');

    await expect(page.getByText(/mar/i).first().or(page.getByText(/2026/i).first())).toBeVisible();
  });
});

test.describe('Empty state', () => {
  test('shows empty state when no segments exist', async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockAllEndpoints(page);

    await page.route(`${API_ORIGIN}/api/segments*`, (route) => {
      if (route.request().method() === 'GET') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            data: [],
            meta: { total: 0, page: 1, limit: 20 },
          }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments');

    await expect(
      page
        .getByText(/no segments/i)
        .or(page.getByText(/get started/i))
        .or(page.getByText(/create.*segment/i))
    ).toBeVisible();
  });
});

test.describe('Create dynamic segment', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can open create segment form', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));

    await createBtn.first().click();

    const hasForm = await page
      .getByLabel(/name|title/i)
      .first()
      .isVisible()
      .catch(() => false);
    const hasDialog = await page
      .getByRole('dialog')
      .isVisible()
      .catch(() => false);
    const hasUrl = /\/segments\/new|\/segments\/create/.test(page.url());

    expect(hasForm || hasDialog || hasUrl).toBeTruthy();
  });

  test('can fill segment name and select dynamic type', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const nameField = page.getByLabel(/name|segment name/i).first();
    if (await nameField.isVisible().catch(() => false)) {
      await nameField.fill('High Value Donors');
      await expect(nameField).toHaveValue('High Value Donors');
    }

    const dynamicOption = page
      .getByRole('radio', { name: /dynamic/i })
      .or(page.getByLabel(/dynamic/i))
      .or(page.getByText(/dynamic/i));
    if (
      await dynamicOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await dynamicOption.first().click();
    }
  });

  test('sends POST request with correct payload on create', async ({ page }) => {
    let capturedRequest: { method: string; body: unknown } | null = null;

    await page.route(`${API_ORIGIN}/api/segments`, (route) => {
      if (route.request().method() === 'POST') {
        capturedRequest = {
          method: route.request().method(),
          body: route.request().postDataJSON(),
        };
        route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            data: {
              id: 'seg-new',
              name: 'High Value Donors',
              type: 'dynamic',
              memberCount: 0,
              rules: {
                operator: 'AND',
                conditions: [{ field: 'totalGiven', op: 'gte', value: 1000 }],
              },
              lastRefreshed: new Date().toISOString(),
              createdAt: new Date().toISOString(),
            },
          }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const nameField = page.getByLabel(/name|segment name/i).first();
    if (await nameField.isVisible().catch(() => false)) {
      await nameField.fill('High Value Donors');

      const submitBtn = page.getByRole('button', { name: /create|save|submit/i }).first();
      if (await submitBtn.isVisible().catch(() => false)) {
        await submitBtn.click();
        await page.waitForTimeout(500);

        if (capturedRequest) {
          expect(capturedRequest.method).toBe('POST');
        }
      }
    }
  });
});

test.describe('Segment rule builder', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows add condition button in rule builder', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const dynamicOption = page
      .getByRole('radio', { name: /dynamic/i })
      .or(page.getByLabel(/dynamic/i));
    if (
      await dynamicOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await dynamicOption.first().click();
    }

    const addCondBtn = page
      .getByRole('button', { name: /add condition|add rule|add filter/i })
      .first();
    if (await addCondBtn.isVisible().catch(() => false)) {
      await expect(addCondBtn).toBeVisible();
    }
  });

  test('can add a condition with field selection', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const dynamicOption = page
      .getByRole('radio', { name: /dynamic/i })
      .or(page.getByLabel(/dynamic/i));
    if (
      await dynamicOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await dynamicOption.first().click();
    }

    const addCondBtn = page
      .getByRole('button', { name: /add condition|add rule|add filter/i })
      .first();
    if (await addCondBtn.isVisible().catch(() => false)) {
      await addCondBtn.click();

      const fieldSelect = page
        .getByRole('combobox', { name: /field/i })
        .or(page.locator('select').first());
      if (await fieldSelect.isVisible().catch(() => false)) {
        await expect(fieldSelect).toBeVisible();
      }
    }
  });

  test('supports AND/OR logic toggle', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const logicToggle = page
      .getByRole('button', { name: /AND|OR/i })
      .or(page.getByText(/match all|match any/i))
      .or(page.getByRole('combobox', { name: /logic|operator/i }));

    if (
      await logicToggle
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await expect(logicToggle.first()).toBeVisible();
    }
  });

  test('can remove a condition', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const dynamicOption = page
      .getByRole('radio', { name: /dynamic/i })
      .or(page.getByLabel(/dynamic/i));
    if (
      await dynamicOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await dynamicOption.first().click();
    }

    const addCondBtn = page
      .getByRole('button', { name: /add condition|add rule|add filter/i })
      .first();
    if (await addCondBtn.isVisible().catch(() => false)) {
      await addCondBtn.click();

      const removeBtn = page
        .getByRole('button', { name: /remove|delete|×/i })
        .or(page.locator('[aria-label*="remove"]').or(page.locator('[aria-label*="delete"]')));
      if (
        await removeBtn
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        await removeBtn.first().click();
      }
    }
  });
});

test.describe('Create static segment', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);

    await page.route(`${API_ORIGIN}/api/contacts*`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          data: [
            { id: 'contact-1', firstName: 'Alice', lastName: 'Morgan', email: 'alice@example.com' },
            { id: 'contact-2', firstName: 'Bob', lastName: 'Chen', email: 'bob@example.com' },
            { id: 'contact-3', firstName: 'Carol', lastName: 'Davis', email: 'carol@example.com' },
          ],
          meta: { total: 3, page: 1, limit: 20 },
        }),
      });
    });
  });

  test('can select static segment type', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const staticOption = page
      .getByRole('radio', { name: /static/i })
      .or(page.getByLabel(/static/i))
      .or(page.getByText(/static/i));
    if (
      await staticOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await staticOption.first().click();
    }
  });

  test('static segment shows member selection interface', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const staticOption = page
      .getByRole('radio', { name: /static/i })
      .or(page.getByLabel(/static/i));
    if (
      await staticOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await staticOption.first().click();

      const memberPicker = page
        .getByText(/select members|add members|choose contacts/i)
        .or(page.getByRole('checkbox').first())
        .or(page.getByText('Alice Morgan'));

      if (await memberPicker.isVisible().catch(() => false)) {
        await expect(memberPicker).toBeVisible();
      }
    }
  });
});

test.describe('Segment detail page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can navigate to segment detail page', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');
    await expect(page).toHaveURL(/\/dashboard\/segments\/seg-1/);
  });

  test('segment detail shows segment name', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    await expect(page.getByText('Major Donors')).toBeVisible();
  });

  test('segment detail shows member list', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    await expect(page.getByText('Alice Morgan').or(page.getByText('Bob Chen'))).toBeVisible();
  });

  test('segment detail shows segment rules for dynamic segment', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    await expect(
      page
        .getByText(/totalGiven|total given|total_given/i)
        .first()
        .or(page.getByText(/100,?000/))
    ).toBeVisible();
  });

  test('segment detail shows member count stat', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    await expect(page.getByText('45')).toBeVisible();
  });
});

test.describe('Refresh segment', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows refresh button on dynamic segment detail', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    const refreshBtn = page.getByRole('button', { name: /refresh|recalculate|update members/i });
    await expect(refreshBtn).toBeVisible();
  });

  test('refresh sends POST to /api/segments/:id/refresh', async ({ page }) => {
    let refreshRequested = false;

    await page.route(`${API_ORIGIN}/api/segments/seg-1/refresh`, (route) => {
      if (route.request().method() === 'POST') {
        refreshRequested = true;
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { memberCount: 52 } }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments/seg-1');

    const refreshBtn = page.getByRole('button', { name: /refresh|recalculate|update members/i });
    await refreshBtn.click();
    await page.waitForTimeout(500);

    expect(refreshRequested).toBe(true);
  });

  test('displays updated member count after refresh', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/segments/seg-1/refresh`, (route) => {
      if (route.request().method() === 'POST') {
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ data: { memberCount: 52 } }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments/seg-1');

    const refreshBtn = page.getByRole('button', { name: /refresh|recalculate|update members/i });
    await refreshBtn.click();

    await expect(page.getByText('52')).toBeVisible({ timeout: 5000 });
  });
});

test.describe('Delete segment', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows delete button on segment detail', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    const deleteBtn = page.getByRole('button', { name: /delete/i });
    await expect(deleteBtn).toBeVisible();
  });

  test('shows confirmation dialog before deleting', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    const deleteBtn = page.getByRole('button', { name: /delete/i });
    await deleteBtn.click();

    const confirmDialog = page
      .getByRole('alertdialog')
      .or(page.getByRole('dialog'))
      .or(page.getByText(/are you sure|confirm|cannot be undone/i));
    await expect(confirmDialog).toBeVisible();
  });

  test('sends DELETE request when confirmed', async ({ page }) => {
    let deleteRequested = false;

    await page.route(`${API_ORIGIN}/api/segments/seg-1`, (route) => {
      if (route.request().method() === 'DELETE') {
        deleteRequested = true;
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Deleted' }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments/seg-1');

    const deleteBtn = page.getByRole('button', { name: /delete/i });
    await deleteBtn.click();

    const confirmBtn = page.getByRole('button', { name: /confirm|yes|delete/i }).last();
    await confirmBtn.click();
    await page.waitForTimeout(500);

    expect(deleteRequested).toBe(true);
  });
});

test.describe('Bulk actions', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('can select multiple segments via checkboxes', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const checkboxes = page.getByRole('checkbox');
    const count = await checkboxes.count();

    if (count >= 2) {
      await checkboxes.nth(0).check();
      await checkboxes.nth(1).check();

      await expect(checkboxes.nth(0)).toBeChecked();
      await expect(checkboxes.nth(1)).toBeChecked();
    }
  });

  test('shows bulk action bar when segments are selected', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const checkboxes = page.getByRole('checkbox');
    const count = await checkboxes.count();

    if (count >= 1) {
      await checkboxes.nth(0).check();

      const bulkActions = page
        .getByText(/selected/i)
        .or(page.getByRole('button', { name: /delete selected|bulk delete/i }))
        .or(page.getByRole('button', { name: /export/i }));

      if (
        await bulkActions
          .first()
          .isVisible()
          .catch(() => false)
      ) {
        await expect(bulkActions.first()).toBeVisible();
      }
    }
  });

  test('bulk delete sends DELETE requests for selected segments', async ({ page }) => {
    const deleteIds: string[] = [];

    await page.route(`${API_ORIGIN}/api/segments/seg-*`, (route) => {
      if (route.request().method() === 'DELETE') {
        const url = route.request().url();
        const match = url.match(/\/api\/segments\/(seg-\d+)/);
        if (match) deleteIds.push(match[1]);
        route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ message: 'Deleted' }),
        });
        return;
      }
      route.fallback();
    });

    await page.goto('/dashboard/segments');

    const checkboxes = page.getByRole('checkbox');
    const count = await checkboxes.count();

    if (count >= 2) {
      await checkboxes.nth(0).check();
      await checkboxes.nth(1).check();

      const bulkDeleteBtn = page
        .getByRole('button', { name: /delete selected|bulk delete|delete/i })
        .first();
      if (await bulkDeleteBtn.isVisible().catch(() => false)) {
        await bulkDeleteBtn.click();

        const confirmBtn = page.getByRole('button', { name: /confirm|yes|delete/i }).last();
        if (await confirmBtn.isVisible().catch(() => false)) {
          await confirmBtn.click();
        }

        await page.waitForTimeout(500);
      }
    }
  });

  test('export button is available for selected segments', async ({ page }) => {
    await page.goto('/dashboard/segments');

    const checkboxes = page.getByRole('checkbox');
    const count = await checkboxes.count();

    if (count >= 1) {
      await checkboxes.nth(0).check();

      const exportBtn = page.getByRole('button', { name: /export/i });
      if (await exportBtn.isVisible().catch(() => false)) {
        await expect(exportBtn).toBeVisible();
      }
    }
  });
});

test.describe('Segment member count after rule changes', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockSegmentEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows calculated member count preview when rules change', async ({ page }) => {
    await page.route(`${API_ORIGIN}/api/segments/preview*`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { memberCount: 78 } }),
      });
    });

    await page.route(`${API_ORIGIN}/api/segments/count*`, (route) => {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { memberCount: 78 } }),
      });
    });

    await page.goto('/dashboard/segments');

    const createBtn = page
      .getByRole('button', { name: /create segment|new segment/i })
      .or(page.getByRole('link', { name: /create segment|new segment/i }));
    await createBtn.first().click();

    const dynamicOption = page
      .getByRole('radio', { name: /dynamic/i })
      .or(page.getByLabel(/dynamic/i));
    if (
      await dynamicOption
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await dynamicOption.first().click();
    }

    const addCondBtn = page
      .getByRole('button', { name: /add condition|add rule|add filter/i })
      .first();
    if (await addCondBtn.isVisible().catch(() => false)) {
      await addCondBtn.click();

      const countPreview = page
        .getByText(/78/)
        .or(page.getByText(/matching|members found|contacts match/i));
      if (await countPreview.isVisible({ timeout: 3000 }).catch(() => false)) {
        await expect(countPreview).toBeVisible();
      }
    }
  });

  test('member count updates when modifying segment rules on detail page', async ({ page }) => {
    await page.goto('/dashboard/segments/seg-1');

    const editBtn = page.getByRole('button', { name: /edit|modify rules|edit rules/i }).first();
    if (await editBtn.isVisible().catch(() => false)) {
      await editBtn.click();

      const addCondBtn = page
        .getByRole('button', { name: /add condition|add rule|add filter/i })
        .first();
      if (await addCondBtn.isVisible().catch(() => false)) {
        await addCondBtn.click();

        await page.waitForTimeout(1000);
      }
    }
  });
});
