/**
 * Segments Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/segments/service.js', () => ({
  segmentService: {
    listSegments: vi.fn(),
    getSegment: vi.fn(),
    createSegment: vi.fn(),
    updateSegment: vi.fn(),
    deleteSegment: vi.fn(),
    previewSegment: vi.fn(),
    getSegmentContacts: vi.fn(),
    refreshSegment: vi.fn(),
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

import { segmentService } from '../../src/modules/segments/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = segmentService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const SEGMENT_ID = 'segment-uuid-123';

const mockSegment = {
  id: SEGMENT_ID,
  organizationId: ORG_ID,
  name: 'High-Value Donors',
  isDynamic: true,
  contactCount: 42,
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
// GET /api/segments
// ---------------------------------------------------------------------------
describe('GET /api/segments', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/segments' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns segment list', async () => {
    const page = {
      data: [mockSegment],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listSegments.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(SEGMENT_ID);
    expect(res.json().meta.total).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// GET /api/segments/:id
// ---------------------------------------------------------------------------
describe('GET /api/segments/:id', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/segments/${SEGMENT_ID}` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns segment', async () => {
    mockService.getSegment.mockResolvedValueOnce(mockSegment);

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(SEGMENT_ID);
  });

  it('404 for unknown segment', async () => {
    mockService.getSegment.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for cross-org access (IDOR is 404, not 403)', async () => {
    mockService.getSegment.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/segments
// ---------------------------------------------------------------------------
describe('POST /api/segments', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createSegment.mockResolvedValueOnce(mockSegment);

    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'High-Value Donors',
        rules: { combinator: 'and', rules: [] },
        isDynamic: true,
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('422 with empty name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ isDynamic: true }),
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/segments/:id
// ---------------------------------------------------------------------------
describe('PUT /api/segments/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token', async () => {
    mockService.updateSegment.mockResolvedValueOnce({ ...mockSegment, name: 'Updated' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown segment', async () => {
    mockService.updateSegment.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: '/api/segments/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/segments/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/segments/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteSegment.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/segments/${SEGMENT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('404 for unknown segment', async () => {
    mockService.deleteSegment.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/segments/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/segments/preview
// ---------------------------------------------------------------------------
describe('POST /api/segments/preview', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments/preview',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rules: { combinator: 'and', rules: [] } }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns preview result', async () => {
    mockService.previewSegment.mockResolvedValueOnce({ count: 15, samples: [] });

    const res = await app.inject({
      method: 'POST',
      url: '/api/segments/preview',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rules: { combinator: 'and', rules: [{ field: 'total_given', operator: '>=', value: 1000 }] },
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/segments/:id/contacts
// ---------------------------------------------------------------------------
describe('GET /api/segments/:id/contacts', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/segments/${SEGMENT_ID}/contacts` });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns segment contacts', async () => {
    const page = {
      data: [{ id: 'contact-1', email: 'donor@example.com' }],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.getSegmentContacts.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${SEGMENT_ID}/contacts`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().meta.total).toBe(1);
  });
});

// ---------------------------------------------------------------------------
// POST /api/segments/:id/refresh
// ---------------------------------------------------------------------------
describe('POST /api/segments/:id/refresh', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/segments/${SEGMENT_ID}/refresh`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('200 refreshes segment', async () => {
    mockService.refreshSegment.mockResolvedValueOnce({ ...mockSegment, contactCount: 50 });

    const res = await app.inject({
      method: 'POST',
      url: `/api/segments/${SEGMENT_ID}/refresh`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown segment refresh', async () => {
    mockService.refreshSegment.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/segments/nonexistent/refresh',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// GET /api/segments/:id/contacts — additional
// ---------------------------------------------------------------------------
describe('GET /api/segments/:id/contacts (extended)', () => {
  it('404 for unknown segment contacts', async () => {
    mockService.getSegmentContacts.mockRejectedValueOnce(
      new NotFoundError('Segment not found', 'SEGMENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments/nonexistent/contacts',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('200 with pagination params', async () => {
    const page = {
      data: [],
      pagination: { total: 100, page: 5, limit: 10, totalPages: 10 },
    };
    mockService.getSegmentContacts.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${SEGMENT_ID}/contacts?page=5&limit=10`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().meta.totalPages).toBe(10);
  });
});
