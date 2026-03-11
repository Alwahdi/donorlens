/**
 * Workflows Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError, BadRequestError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/workflows/service.js', () => ({
  workflowService: {
    listWorkflows: vi.fn(),
    getWorkflow: vi.fn(),
    createWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
    deleteWorkflow: vi.fn(),
    activateWorkflow: vi.fn(),
    pauseWorkflow: vi.fn(),
    triggerWorkflow: vi.fn(),
    getWorkflowRuns: vi.fn(),
    getTemplates: vi.fn(),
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

import { workflowService } from '../../src/modules/workflows/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = workflowService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const WORKFLOW_ID = 'workflow-uuid-123';
const RUN_ID = 'run-uuid-456';
const CONTACT_ID = '00000000-0000-4000-a000-000000000789';

const mockWorkflow = {
  id: WORKFLOW_ID,
  organizationId: ORG_ID,
  name: 'Welcome Series',
  status: 'draft',
  triggerType: 'event',
};

const mockRun = {
  id: RUN_ID,
  workflowId: WORKFLOW_ID,
  contactId: CONTACT_ID,
  status: 'running',
  currentStep: 0,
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
// GET /api/workflows/templates
// ---------------------------------------------------------------------------
describe('GET /api/workflows/templates', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/workflows/templates' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns templates', async () => {
    mockService.getTemplates.mockReturnValueOnce([{ id: 'tpl-1', name: 'Welcome' }]);

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/templates',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/workflows
// ---------------------------------------------------------------------------
describe('GET /api/workflows', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/workflows' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns workflow list', async () => {
    const page = {
      data: [mockWorkflow],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listWorkflows.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(WORKFLOW_ID);
    expect(res.json().meta.total).toBe(1);
  });

  it('200 with status filter', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listWorkflows.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows?status=active',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/workflows/:id
// ---------------------------------------------------------------------------
describe('GET /api/workflows/:id', () => {
  it('200 returns workflow', async () => {
    mockService.getWorkflow.mockResolvedValueOnce(mockWorkflow);

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${WORKFLOW_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(WORKFLOW_ID);
  });

  it('404 for unknown workflow', async () => {
    mockService.getWorkflow.mockRejectedValueOnce(
      new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/workflows
// ---------------------------------------------------------------------------
describe('POST /api/workflows', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createWorkflow.mockResolvedValueOnce(mockWorkflow);

    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Welcome Series',
        trigger_type: 'event',
        trigger_config: { event: 'donation.created' },
        steps: [],
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('422 with missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ trigger_type: 'event' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing trigger_type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid trigger_type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/workflows',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test', trigger_type: 'invalid' }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/workflows/:id
// ---------------------------------------------------------------------------
describe('PUT /api/workflows/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/workflows/${WORKFLOW_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token', async () => {
    mockService.updateWorkflow.mockResolvedValueOnce({ ...mockWorkflow, name: 'Updated' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/workflows/${WORKFLOW_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown workflow', async () => {
    mockService.updateWorkflow.mockRejectedValueOnce(
      new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: '/api/workflows/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/workflows/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/workflows/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/workflows/${WORKFLOW_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteWorkflow.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/workflows/${WORKFLOW_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('404 for unknown workflow', async () => {
    mockService.deleteWorkflow.mockRejectedValueOnce(
      new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/workflows/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/workflows/:id/activate
// ---------------------------------------------------------------------------
describe('POST /api/workflows/:id/activate', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/activate`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 activates workflow', async () => {
    mockService.activateWorkflow.mockResolvedValueOnce({ ...mockWorkflow, status: 'active' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/activate`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('400 for archived workflow', async () => {
    mockService.activateWorkflow.mockRejectedValueOnce(
      new BadRequestError('Cannot activate an archived workflow', 'WORKFLOW_ARCHIVED')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/activate`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/workflows/:id/pause
// ---------------------------------------------------------------------------
describe('POST /api/workflows/:id/pause', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/pause`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 pauses workflow', async () => {
    mockService.pauseWorkflow.mockResolvedValueOnce({ ...mockWorkflow, status: 'paused' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/pause`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('400 for non-active workflow', async () => {
    mockService.pauseWorkflow.mockRejectedValueOnce(
      new BadRequestError('Only active workflows can be paused', 'WORKFLOW_NOT_ACTIVE')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/pause`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// POST /api/workflows/:id/trigger
// ---------------------------------------------------------------------------
describe('POST /api/workflows/:id/trigger', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/trigger`,
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId: CONTACT_ID }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 triggers workflow', async () => {
    mockService.triggerWorkflow.mockResolvedValueOnce(mockRun);

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/trigger`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId: CONTACT_ID }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('400 for non-active workflow', async () => {
    mockService.triggerWorkflow.mockRejectedValueOnce(
      new BadRequestError('Workflow must be active to trigger', 'WORKFLOW_NOT_ACTIVE')
    );

    const res = await app.inject({
      method: 'POST',
      url: `/api/workflows/${WORKFLOW_ID}/trigger`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ contactId: CONTACT_ID }),
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/workflows/:id/runs
// ---------------------------------------------------------------------------
describe('GET /api/workflows/:id/runs', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/workflows/${WORKFLOW_ID}/runs` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns workflow runs', async () => {
    const page = {
      data: [mockRun],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.getWorkflowRuns.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/workflows/${WORKFLOW_ID}/runs`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(RUN_ID);
    expect(res.json().meta.total).toBe(1);
  });

  it('404 for unknown workflow runs', async () => {
    mockService.getWorkflowRuns.mockRejectedValueOnce(
      new NotFoundError('Workflow not found', 'WORKFLOW_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/workflows/nonexistent/runs',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});
