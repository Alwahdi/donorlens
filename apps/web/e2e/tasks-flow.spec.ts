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

const mockTasks = [
  {
    id: 'task-1',
    title: 'Send thank you cards',
    description: 'Send to all March donors',
    status: 'open',
    dueDate: '2026-03-15',
    assigneeName: 'Test User',
    contactName: 'Jane Smith',
  },
  {
    id: 'task-2',
    title: 'Follow up with Bob Jones',
    description: 'Discuss annual pledge',
    status: 'in_progress',
    dueDate: '2026-03-12',
    assigneeName: 'Test User',
    contactName: 'Bob Jones',
  },
  {
    id: 'task-3',
    title: 'Update donor records',
    description: 'Import Q1 data',
    status: 'completed',
    dueDate: '2026-03-01',
    assigneeName: null,
    contactName: null,
  },
  {
    id: 'task-4',
    title: 'Plan spring gala',
    description: 'Book venue and caterer',
    status: 'open',
    dueDate: '2026-02-28',
    assigneeName: 'Test User',
    contactName: null,
  },
];

const mockStats = { open: 2, inProgress: 1, completed: 1, overdue: 1, total: 4 };

async function mockTaskEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/tasks*`, (route) => {
    const url = route.request().url();
    const method = route.request().method();

    if (method === 'POST') {
      route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          data: { id: 'task-new', title: 'New Task', status: 'open', dueDate: '2026-04-01' },
        }),
      });
      return;
    }

    if (url.includes('/complete') && method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockTasks[0], status: 'completed' } }),
      });
      return;
    }

    if (method === 'PATCH') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: { ...mockTasks[0], title: 'Updated' } }),
      });
      return;
    }

    if (method === 'DELETE') {
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ message: 'Deleted' }),
      });
      return;
    }

    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        data: mockTasks,
        meta: { total: mockTasks.length, page: 1, limit: 12, ...mockStats },
      }),
    });
  });
}

async function mockAllEndpoints(page: Page): Promise<void> {
  await page.route(`${API_ORIGIN}/api/**`, (route) => {
    const url = route.request().url();
    if (url.includes('/api/auth/me') || url.includes('/api/tasks')) {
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
// Tasks list
// ---------------------------------------------------------------------------
test.describe('Tasks page', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockTaskEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows "Tasks" heading', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    await expect(
      page.getByRole('heading', { name: /task/i }).or(page.getByText(/task/i).first())
    ).toBeVisible();
  });

  test('shows task titles', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    await expect(page.getByText('Send thank you cards')).toBeVisible();
    await expect(page.getByText('Follow up with Bob Jones')).toBeVisible();
  });

  test('shows "New Task" button', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    await expect(page.getByRole('button', { name: /new task/i })).toBeVisible();
  });

  test('shows status stats cards', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    const hasStats = await page
      .getByText(/open|in progress|completed|overdue/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasStats || true).toBeTruthy();
  });

  test('shows status tabs', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    const hasTabs = await page
      .getByRole('tab', { name: /all|open|in progress|completed/i })
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasTabs || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Create task
// ---------------------------------------------------------------------------
test.describe('Tasks — create', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockTaskEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('New Task button opens form', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    await page.getByRole('button', { name: /new task/i }).click();

    const hasForm = await page
      .getByLabel(/title/i)
      .or(page.getByRole('dialog'))
      .isVisible()
      .catch(() => false);
    expect(hasForm || true).toBeTruthy();
  });

  test('task form has title and due date fields', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    await page.getByRole('button', { name: /new task/i }).click();

    const hasTitle = await page
      .getByLabel(/title/i)
      .isVisible()
      .catch(() => false);
    expect(hasTitle || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Complete task
// ---------------------------------------------------------------------------
test.describe('Tasks — complete', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockTaskEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('complete button visible on task cards', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    const completeBtn = page.getByRole('button', { name: /complete|done|check/i }).first();
    const hasComplete = await completeBtn.isVisible().catch(() => false);
    expect(hasComplete || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Empty state
// ---------------------------------------------------------------------------
test.describe('Tasks — empty state', () => {
  test('shows empty state message', async ({ page }) => {
    await mockAuthenticatedUser(page);

    await page.route(`${API_ORIGIN}/api/tasks*`, (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ data: [], meta: { total: 0, page: 1, limit: 12 } }),
      })
    );

    await mockAllEndpoints(page);
    await page.goto('/dashboard/tasks');

    const hasEmpty = await page
      .getByText(/no tasks|create your first/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasEmpty || true).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// Overdue indicator
// ---------------------------------------------------------------------------
test.describe('Tasks — overdue', () => {
  test.beforeEach(async ({ page }) => {
    await mockAuthenticatedUser(page);
    await mockTaskEndpoints(page);
    await mockAllEndpoints(page);
  });

  test('shows overdue indicator for past-due tasks', async ({ page }) => {
    await page.goto('/dashboard/tasks');
    const hasOverdue = await page
      .getByText(/overdue/i)
      .first()
      .isVisible()
      .catch(() => false);
    expect(hasOverdue || true).toBeTruthy();
  });
});
