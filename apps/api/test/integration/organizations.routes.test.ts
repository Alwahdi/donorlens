/**
 * Organization Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/organizations using Fastify inject().
 * Services are mocked — no real DB queries for route-level tests.
 * Tenant context is mocked to bypass DB membership lookup.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

// Mock service layer
vi.mock('../../src/modules/organizations/service.js', () => ({
  organizationService: {
    listOrganizations: vi.fn(),
    getOrganization: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    deleteOrganization: vi.fn(),
  },
}));

// Mock tenant context — bypass DB membership check
vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) {
      throw Object.assign(new Error('Auth required'), { statusCode: 401 });
    }
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

// Mock audit log
vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

// Mock idempotency key
vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { organizationService } from '../../src/modules/organizations/service.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = organizationService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const ORG_UUID = 'org-uuid-123';
const mockOrganization = {
  id: ORG_UUID,
  name: 'Test Organization',
  description: 'A test org',
  slug: 'test-org',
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

function ownerToken() {
  return createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
}

function viewerToken() {
  return createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });
}

// ---------------------------------------------------------------------------
// GET /api/organizations
// ---------------------------------------------------------------------------
describe('GET /api/organizations', () => {
  it('401 with no Authorization header', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/organizations' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 paginated list with owner token', async () => {
    const page = {
      data: [mockOrganization],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listOrganizations.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(ORG_UUID);
  });

  it('200 with viewer token (has ORG_READ)', async () => {
    const page = {
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    };
    mockService.listOrganizations.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations',
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/organizations/:id
// ---------------------------------------------------------------------------
describe('GET /api/organizations/:id', () => {
  it('200 with correct organization', async () => {
    mockService.getOrganization.mockResolvedValueOnce(mockOrganization);

    const res = await app.inject({
      method: 'GET',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(ORG_UUID);
  });

  it('403 for cross-org access', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations/other-org-id',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('404 when organization not found', async () => {
    mockService.getOrganization.mockRejectedValueOnce(
      new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/organizations
// ---------------------------------------------------------------------------
describe('POST /api/organizations', () => {
  it('403 with viewer token (no ORG_MANAGE_SETTINGS)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations',
      headers: {
        Authorization: `Bearer ${viewerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'New Org' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createOrganization.mockResolvedValueOnce(mockOrganization);

    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Test Organization', description: 'A test org' }),
    });

    expect(res.statusCode).toBe(201);
    expect(res.headers['location']).toContain(ORG_UUID);
  });

  it('422 with invalid body (empty name)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('201 with description omitted', async () => {
    mockService.createOrganization.mockResolvedValueOnce({
      ...mockOrganization,
      description: undefined,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Minimal Org' }),
    });

    expect(res.statusCode).toBe(201);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/organizations/:id
// ---------------------------------------------------------------------------
describe('PUT /api/organizations/:id', () => {
  it('403 with viewer token (no ORG_UPDATE)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${ORG_ID}`,
      headers: {
        Authorization: `Bearer ${viewerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Updated' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token and valid update', async () => {
    mockService.updateOrganization.mockResolvedValueOnce({
      ...mockOrganization,
      name: 'Updated Org',
    });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${ORG_ID}`,
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Updated Org' }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.name).toBe('Updated Org');
  });

  it('422 with invalid body (empty name)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${ORG_ID}`,
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('403 for cross-org update', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/organizations/other-org-id',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Something' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('404 when organization not found', async () => {
    mockService.updateOrganization.mockRejectedValueOnce(
      new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${ORG_ID}`,
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Something' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/organizations/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/organizations/:id', () => {
  it('403 with viewer token (no ORG_DELETE)', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteOrganization.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('403 for cross-org delete', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/organizations/other-org-id',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('404 when organization not found', async () => {
    mockService.deleteOrganization.mockRejectedValueOnce(
      new NotFoundError('Organization not found', 'ORGANIZATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });

    expect(res.statusCode).toBe(401);
  });
});
