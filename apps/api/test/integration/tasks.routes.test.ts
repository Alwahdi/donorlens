/**
 * Tasks Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/tasks/service.js', () => ({
  taskService: {
    listTasks: vi.fn(),
    getTask: vi.fn(),
    createTask: vi.fn(),
    updateTask: vi.fn(),
    completeTask: vi.fn(),
    deleteTask: vi.fn(),
    listContactTasks: vi.fn(),
  },
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { taskService } from '../../src/modules/tasks/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = taskService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const TASK_ID = 'task-uuid-123';
const CONTACT_ID = 'contact-uuid-456';

const mockTask = {
  id: TASK_ID,
  organizationId: ORG_ID,
  title: 'Follow up with donor',
  status: 'open',
  priority: 'medium',
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

// ---------------------------------------------------------------------------
// GET /api/tasks
// ---------------------------------------------------------------------------
describe('GET /api/tasks', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/tasks' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns task list', async () => {
    const page = {
      data: [mockTask],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listTasks.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(TASK_ID);
    expect(res.json().meta.total).toBe(1);
  });

  it('200 with filters', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listTasks.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks?status=completed&priority=high',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/tasks/:id
// ---------------------------------------------------------------------------
describe('GET /api/tasks/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/tasks/${TASK_ID}` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns task', async () => {
    mockService.getTask.mockResolvedValueOnce(mockTask);

    const res = await app.inject({
      method: 'GET',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(TASK_ID);
  });

  it('404 for unknown task', async () => {
    mockService.getTask.mockRejectedValueOnce(
      new NotFoundError('Task not found', 'TASK_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/tasks/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for cross-org access (IDOR is 404, not 403)', async () => {
    mockService.getTask.mockRejectedValueOnce(
      new NotFoundError('Task not found', 'TASK_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/tasks
// ---------------------------------------------------------------------------
describe('POST /api/tasks', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createTask.mockResolvedValueOnce(mockTask);

    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Follow up with donor',
        priority: 'medium',
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('422 with empty title', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing title', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ priority: 'high' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid priority', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', priority: 'critical' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid contactId format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Test', contactId: 'not-a-uuid' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('201 with all optional fields', async () => {
    mockService.createTask.mockResolvedValueOnce(mockTask);

    const res = await app.inject({
      method: 'POST',
      url: '/api/tasks',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Full task',
        description: 'Detailed description',
        priority: 'urgent',
        dueDate: '2026-03-01T12:00:00Z',
        tags: ['follow-up', 'vip'],
      }),
    });

    expect(res.statusCode).toBe(201);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/tasks/:id
// ---------------------------------------------------------------------------
describe('PUT /api/tasks/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token', async () => {
    mockService.updateTask.mockResolvedValueOnce({ ...mockTask, title: 'Updated' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown task', async () => {
    mockService.updateTask.mockRejectedValueOnce(
      new NotFoundError('Task not found', 'TASK_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: '/api/tasks/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Updated' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/tasks/:id/complete
// ---------------------------------------------------------------------------
describe('PATCH /api/tasks/:id/complete', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/tasks/${TASK_ID}/complete`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 completes task', async () => {
    mockService.completeTask.mockResolvedValueOnce({ ...mockTask, status: 'completed' });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/tasks/${TASK_ID}/complete`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown task', async () => {
    mockService.completeTask.mockRejectedValueOnce(
      new NotFoundError('Task not found', 'TASK_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/tasks/nonexistent/complete',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/tasks/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/tasks/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteTask.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('404 for unknown task', async () => {
    mockService.deleteTask.mockRejectedValueOnce(
      new NotFoundError('Task not found', 'TASK_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/tasks/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// GET /api/contacts/:contactId/tasks
// ---------------------------------------------------------------------------
describe('GET /api/contacts/:contactId/tasks', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/contacts/${CONTACT_ID}/tasks` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns contact tasks', async () => {
    const page = {
      data: [mockTask],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listContactTasks.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}/tasks`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().meta.total).toBe(1);
  });

  it('200 returns empty list for contact with no tasks', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listContactTasks.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}/tasks`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/tasks/:id — validation
// ---------------------------------------------------------------------------
describe('PUT /api/tasks/:id (validation)', () => {
  it('422 with invalid status', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/tasks/${TASK_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'invalid_status' }),
    });

    expect(res.statusCode).toBe(422);
  });
});
