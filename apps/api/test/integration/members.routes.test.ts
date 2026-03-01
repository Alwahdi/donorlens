/**
 * Member Management Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/organizations/members using Fastify inject().
 * Services are mocked — no real DB queries for route-level tests.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

// Mock DB pool
const { mockPool } = vi.hoisted(() => ({
  mockPool: { query: vi.fn() },
}));

vi.mock('../../src/infrastructure/database/client.js', () => ({
  pool: mockPool,
}));

// Mock service layer (organization service)
vi.mock('../../src/modules/organizations/service.js', () => ({
  organizationService: {
    listOrganizations: vi.fn(),
    getOrganization: vi.fn(),
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    deleteOrganization: vi.fn(),
  },
}));

// Mock tenant context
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

// Mock event bus
vi.mock('../../src/infrastructure/events/bus.js', () => ({
  eventBus: { publish: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('../../src/infrastructure/events/domain-events.js', () => ({
  DomainEvents: {
    MEMBER_INVITED: 'member.invited',
    MEMBER_ROLE_CHANGED: 'member.role_changed',
    MEMBER_REMOVED: 'member.removed',
    ORGANIZATION_CREATED: 'organization.created',
    ORGANIZATION_UPDATED: 'organization.updated',
    ORGANIZATION_DELETED: 'organization.deleted',
  },
}));

import { buildTestApp } from '../helpers/server.helper.js';

let app: FastifyInstance;

const ORG_ID = 'test-org-id';
const CURRENT_USER_ID = 'user-1';
const TARGET_USER_ID = 'user-2';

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
  return createTestToken({ sub: CURRENT_USER_ID, organizationId: ORG_ID, role: 'owner' });
}

function viewerToken() {
  return createTestToken({ sub: 'user-viewer', organizationId: ORG_ID, role: 'viewer' });
}

function mockQueryResult(rows: any[] = []) {
  return { rows, rowCount: rows.length };
}

// ---------------------------------------------------------------------------
// GET /api/organizations/members
// ---------------------------------------------------------------------------
describe('GET /api/organizations/members', () => {
  it('401 without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/organizations/members' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns member list', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([
      { id: 'm-1', user_id: CURRENT_USER_ID, role: 'owner', joined_at: '2025-01-01', email: 'owner@test.com', first_name: 'Owner', last_name: 'User' },
      { id: 'm-2', user_id: TARGET_USER_ID, role: 'member', joined_at: '2025-02-01', email: 'member@test.com', first_name: 'Member', last_name: 'User' },
    ]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations/members',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });
});

// ---------------------------------------------------------------------------
// POST /api/organizations/members/invite
// ---------------------------------------------------------------------------
describe('POST /api/organizations/members/invite', () => {
  it('401 without auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'new@test.com', role: 'member' },
    });
    expect(res.statusCode).toBe(401);
  });

  it('201 invites new user', async () => {
    // existing member check
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));
    // user lookup
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));
    // create user
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ id: 'new-user-id' }]));
    // insert membership
    mockPool.query.mockResolvedValueOnce(mockQueryResult());
    // inviter name lookup
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ first_name: 'Owner', last_name: 'User' }]));

    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { email: 'new@test.com', role: 'member' },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data.email).toBe('new@test.com');
    expect(res.json().data.role).toBe('member');
  });

  it('201 invites existing user', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ id: 'existing-user-id' }]));
    mockPool.query.mockResolvedValueOnce(mockQueryResult());
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ first_name: 'Owner', last_name: null }]));

    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { email: 'existing@test.com', role: 'admin' },
    });

    expect(res.statusCode).toBe(201);
  });

  it('400 when user is already a member', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ id: 'existing' }]));

    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { email: 'duplicate@test.com', role: 'member' },
    });

    expect(res.statusCode).toBe(400);
  });

  it('422 with invalid role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { email: 'test@test.com', role: 'superadmin' },
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid email', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/organizations/members/invite',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { email: 'not-an-email', role: 'member' },
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/organizations/members/:userId/role
// ---------------------------------------------------------------------------
describe('PUT /api/organizations/members/:userId/role', () => {
  it('200 updates member role', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ role: 'member' }]));
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/members/${TARGET_USER_ID}/role`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { role: 'admin' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.role).toBe('admin');
  });

  it('400 blocks self role change', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/members/${CURRENT_USER_ID}/role`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { role: 'viewer' },
    });

    expect(res.statusCode).toBe(400);
  });

  it('404 when member not found', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'PUT',
      url: '/api/organizations/members/nonexistent/role',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { role: 'admin' },
    });

    expect(res.statusCode).toBe(404);
  });

  it('403 cannot change owner role', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ role: 'owner' }]));

    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/members/${TARGET_USER_ID}/role`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { role: 'admin' },
    });

    expect(res.statusCode).toBe(403);
  });

  it('422 with invalid role', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/members/${TARGET_USER_ID}/role`,
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      payload: { role: 'superadmin' },
    });

    expect(res.statusCode).toBe(422);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/organizations/members/:userId
// ---------------------------------------------------------------------------
describe('DELETE /api/organizations/members/:userId', () => {
  it('204 removes member', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ role: 'member' }]));
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/members/${TARGET_USER_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });

  it('400 blocks self removal', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/members/${CURRENT_USER_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(400);
  });

  it('404 when member not found', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/organizations/members/nonexistent',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('403 cannot remove owner', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ role: 'owner' }]));

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/organizations/members/${TARGET_USER_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });
});
