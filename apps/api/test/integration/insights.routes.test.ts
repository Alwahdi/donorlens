/**
 * Insights Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/insights/service.js', () => ({
  insightService: {
    listInsights: vi.fn(),
    getInsight: vi.fn(),
    markRead: vi.fn(),
    dismissInsight: vi.fn(),
    generateInsights: vi.fn(),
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

import { insightService } from '../../src/modules/insights/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = insightService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const INSIGHT_ID = 'insight-uuid-123';

const mockInsight = {
  id: INSIGHT_ID,
  organizationId: ORG_ID,
  type: 'lapsed_donor',
  title: 'Potential lapsed donor detected',
  summary: 'Donor has not given in 12 months',
  severity: 'warning',
  isRead: false,
  isDismissed: false,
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
// GET /api/insights
// ---------------------------------------------------------------------------
describe('GET /api/insights', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/insights' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/insights',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns insight list', async () => {
    const page = {
      data: [mockInsight],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(INSIGHT_ID);
    expect(res.json().meta.total).toBe(1);
  });

  it('200 with type filter', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights?type=lapsed_donor&severity=warning',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 with boolean filters', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights?isRead=false&isDismissed=false',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 with pagination params', async () => {
    const page = {
      data: [],
      pagination: { total: 50, page: 3, limit: 10, totalPages: 5 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights?page=3&limit=10',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().meta.totalPages).toBe(5);
  });

  it('200 returns multiple insights', async () => {
    const page = {
      data: [mockInsight, { ...mockInsight, id: 'insight-2', type: 'milestone' }],
      pagination: { total: 2, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });

  it('200 with viewer role (has INSIGHT_READ)', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listInsights.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/insights',
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/insights/:id/read
// ---------------------------------------------------------------------------
describe('PATCH /api/insights/:id/read', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/read`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 with viewer role (has INSIGHT_READ)', async () => {
    mockService.markRead.mockResolvedValueOnce({ ...mockInsight, isRead: true });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/read`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(200);
  });

  it('200 marks insight as read', async () => {
    mockService.markRead.mockResolvedValueOnce({ ...mockInsight, isRead: true });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/read`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown insight', async () => {
    mockService.markRead.mockRejectedValueOnce(
      new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/insights/nonexistent/read',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// PATCH /api/insights/:id/dismiss
// ---------------------------------------------------------------------------
describe('PATCH /api/insights/:id/dismiss', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/dismiss`,
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 with viewer role (has INSIGHT_READ)', async () => {
    mockService.dismissInsight.mockResolvedValueOnce({ ...mockInsight, isDismissed: true });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/dismiss`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(200);
  });

  it('200 dismisses insight', async () => {
    mockService.dismissInsight.mockResolvedValueOnce({ ...mockInsight, isDismissed: true });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/dismiss`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown insight', async () => {
    mockService.dismissInsight.mockRejectedValueOnce(
      new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/insights/nonexistent/dismiss',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/insights/generate
// ---------------------------------------------------------------------------
describe('POST /api/insights/generate', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/insights/generate',
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 with viewer role (has INSIGHT_READ)', async () => {
    mockService.generateInsights.mockResolvedValueOnce({ generated: 0 });

    const res = await app.inject({
      method: 'POST',
      url: '/api/insights/generate',
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(200);
  });

  it('200 generates insights', async () => {
    mockService.generateInsights.mockResolvedValueOnce({ generated: 5 });

    const res = await app.inject({
      method: 'POST',
      url: '/api/insights/generate',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.generated).toBe(5);
  });

  it('200 generates zero insights', async () => {
    mockService.generateInsights.mockResolvedValueOnce({ generated: 0 });

    const res = await app.inject({
      method: 'POST',
      url: '/api/insights/generate',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.generated).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Cross-org access
// ---------------------------------------------------------------------------
describe('Insights cross-org isolation', () => {
  it('404 when reading insight from different org', async () => {
    mockService.markRead.mockRejectedValueOnce(
      new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/read`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 when dismissing insight from different org', async () => {
    mockService.dismissInsight.mockRejectedValueOnce(
      new NotFoundError('Insight not found', 'INSIGHT_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/dismiss`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Auth edge cases
// ---------------------------------------------------------------------------
describe('Insights auth edge cases', () => {
  it('401 with invalid signature token on list', async () => {
    const { createInvalidSignatureToken } = await import('../helpers/auth.helper.js');
    const res = await app.inject({
      method: 'GET',
      url: '/api/insights',
      headers: { Authorization: `Bearer ${createInvalidSignatureToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token on mark read', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/read`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token on dismiss', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: `/api/insights/${INSIGHT_ID}/dismiss`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token on generate', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/insights/generate',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });
});
