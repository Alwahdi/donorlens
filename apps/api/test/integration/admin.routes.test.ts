/**
 * Admin Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/admin/* using Fastify inject().
 * DB pool is mocked — no real DB queries for route-level tests.
 * Platform admin middleware is mocked to bypass DB/Redis admin check.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------
const { mockPool } = vi.hoisted(() => {
  const mockPool = { query: vi.fn() };
  return { mockPool };
});

vi.mock('../../src/infrastructure/database/client.js', () => ({
  pool: mockPool,
}));

// Mock platform-admin middleware — allow all by default
vi.mock('../../src/infrastructure/auth/platform-admin.js', () => ({
  requirePlatformAdmin: vi.fn(async () => {}),
  isPlatformAdmin: vi.fn().mockResolvedValue(true),
  initPlatformAdminCache: vi.fn(),
}));

// Mock admin audit log
vi.mock('../../src/infrastructure/audit/admin-audit.js', () => ({
  logAdminAction: vi.fn(),
}));

// Mock CSRF
vi.mock('../../src/infrastructure/http/csrf.js', () => ({
  createCsrfMiddleware: vi.fn(() => async () => {}),
  generateCsrfToken: vi.fn(() => 'mock-csrf'),
  buildCsrfCookie: vi.fn(() => ''),
  CSRF_COOKIE_NAME: 'dl_csrf_token',
  CSRF_HEADER_NAME: 'x-csrf-token',
}));

// Mock rate limiting
vi.mock('../../src/infrastructure/http/rate-limit.js', () => ({
  authRateLimitConfig: {},
  globalRateLimitConfig: {},
}));

// Mock blocklist
vi.mock('../../src/infrastructure/auth/blocklist.js', () => ({
  isBlocked: vi.fn().mockResolvedValue(false),
  isTokenBlocked: vi.fn().mockResolvedValue(false),
  isUserTokenRevoked: vi.fn().mockResolvedValue(false),
  initBlocklist: vi.fn(),
  blockToken: vi.fn(),
  revokeAllUserTokens: vi.fn(),
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { adminRoutes } from '../../src/modules/admin/routes.js';
import { requirePlatformAdmin } from '../../src/infrastructure/auth/platform-admin.js';
import { logAdminAction } from '../../src/infrastructure/audit/admin-audit.js';

// ---------------------------------------------------------------------------
// Build a minimal test app with only admin routes
// ---------------------------------------------------------------------------
let app: FastifyInstance;

const PUBLIC_PATHS = ['/health/live', '/health/ready'];

beforeAll(async () => {
  app = Fastify({ logger: false });
  app.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: PUBLIC_PATHS,
    })
  );
  app.setErrorHandler((error, _request, reply) => {
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({ error: { message: error.message } });
    }
    return reply.status(500).send({ error: { message: error.message } });
  });
  await app.register(adminRoutes);
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
const ADMIN_USER_ID = 'admin-user-1';
const TARGET_USER_ID = 'target-user-1';
const ORG_ID = 'org-uuid-1';

function adminToken() {
  return createTestToken({ sub: ADMIN_USER_ID, email: 'admin@test.com' });
}

function mockQueryResult(rows: any[] = [], extra?: Record<string, any>) {
  return { rows, rowCount: rows.length, ...extra };
}

// ---------------------------------------------------------------------------
// AUTH GUARD TESTS
// ---------------------------------------------------------------------------
describe('Admin auth guard', () => {
  it('401 without Authorization header', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/admin/stats' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/stats',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('403 when requirePlatformAdmin rejects', async () => {
    (requirePlatformAdmin as any).mockImplementationOnce(async (_req: any, reply: any) => {
      return reply.status(403).send({
        error: { message: 'Platform administrator access required', code: 'PLATFORM_ADMIN_REQUIRED' },
      });
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/stats',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/stats
// ---------------------------------------------------------------------------
describe('GET /api/admin/stats', () => {
  it('200 returns platform stats', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '10', verified: '6', pending: '3', suspended: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{ total: '50' }]))
      .mockResolvedValueOnce(mockQueryResult([{ total_count: '100', total_volume: '50000', mtd_count: '12', mtd_volume: '6000' }]))
      .mockResolvedValueOnce(mockQueryResult([{ total: '3' }]))
      .mockResolvedValueOnce(mockQueryResult([{ total_platform_fees: '1500' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/stats',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.organizations.total).toBe(10);
    expect(body.data.organizations.verified).toBe(6);
    expect(body.data.users.total).toBe(50);
    expect(body.data.donations.totalCount).toBe(100);
    expect(body.data.donations.totalVolume).toBe(50000);
    expect(body.data.pendingVerifications).toBe(3);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/organizations
// ---------------------------------------------------------------------------
describe('GET /api/admin/organizations', () => {
  it('200 returns paginated organizations', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '2' }]))
      .mockResolvedValueOnce(mockQueryResult([
        { id: 'org-1', name: 'Org A', verificationStatus: 'verified', createdAt: '2025-01-01' },
        { id: 'org-2', name: 'Org B', verificationStatus: 'pending', createdAt: '2025-02-01' },
      ]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/organizations?page=1&limit=20',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('200 filters by status', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{ id: 'org-1', name: 'Org A' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/organizations?status=verified',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const callArgs = mockPool.query.mock.calls[0];
    expect(callArgs[0]).toContain('verification_status');
    expect(callArgs[1]).toContain('verified');
  });

  it('200 filters by search', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{ id: 'org-1', name: 'Test Org' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/organizations?search=test',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain('%test%');
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/organizations/:id
// ---------------------------------------------------------------------------
describe('GET /api/admin/organizations/:id', () => {
  it('200 returns org detail with members and stripe', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ id: ORG_ID, name: 'Test Org', verificationStatus: 'verified' }]))
      .mockResolvedValueOnce(mockQueryResult([{ userId: 'u-1', role: 'owner', email: 'owner@test.com' }]))
      .mockResolvedValueOnce(mockQueryResult([{ stripeAccountId: 'acct_123', onboardingComplete: true }]));

    const res = await app.inject({
      method: 'GET',
      url: `/api/admin/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.id).toBe(ORG_ID);
    expect(body.data.members).toHaveLength(1);
    expect(body.data.stripe.stripeAccountId).toBe('acct_123');
  });

  it('404 when org not found', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/organizations/nonexistent',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('200 returns null stripe when no account', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ id: ORG_ID, name: 'No Stripe Org' }]))
      .mockResolvedValueOnce(mockQueryResult([]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: `/api/admin/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.stripe).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/organizations/:id/suspend
// ---------------------------------------------------------------------------
describe('POST /api/admin/organizations/:id/suspend', () => {
  it('200 suspends organization', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/organizations/${ORG_ID}/suspend`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { reason: 'Policy violation' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('suspended');
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'suspend_organization',
        targetType: 'organization',
        targetId: ORG_ID,
      })
    );
  });

  it('200 suspends without reason', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/organizations/${ORG_ID}/suspend`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/organizations/:id/unsuspend
// ---------------------------------------------------------------------------
describe('POST /api/admin/organizations/:id/unsuspend', () => {
  it('200 unsuspends organization', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/organizations/${ORG_ID}/unsuspend`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('unsuspended');
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'unsuspend_organization' })
    );
  });
});

// ---------------------------------------------------------------------------
// PUT /api/admin/organizations/:id (edit org)
// ---------------------------------------------------------------------------
describe('PUT /api/admin/organizations/:id', () => {
  it('200 updates organization fields', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ id: ORG_ID, name: 'Updated Org' }]));

    const res = await app.inject({
      method: 'PUT',
      url: `/api/admin/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { name: 'Updated Org', email: 'new@org.com' },
    });

    expect(res.statusCode).toBe(200);
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'update_organization', targetId: ORG_ID })
    );
  });

  it('400 with empty body', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/admin/organizations/${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(400);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/users
// ---------------------------------------------------------------------------
describe('GET /api/admin/users', () => {
  it('200 returns paginated users', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '2' }]))
      .mockResolvedValueOnce(mockQueryResult([
        { id: 'u-1', email: 'a@test.com', created_at: '2025-01-01', is_platform_admin: false, organizations: [] },
        { id: 'u-2', email: 'b@test.com', created_at: '2025-02-01', is_platform_admin: true, organizations: [] },
      ]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/users?page=1&limit=20',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('200 filters by search', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{ id: 'u-1', email: 'found@test.com' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/users?search=found',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain('%found%');
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/users/:id/disable
// ---------------------------------------------------------------------------
describe('POST /api/admin/users/:id/disable', () => {
  it('200 disables user', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${TARGET_USER_ID}/disable`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { reason: 'Abuse' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('disabled');
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'disable_user', targetId: TARGET_USER_ID })
    );
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/users/:id/enable
// ---------------------------------------------------------------------------
describe('POST /api/admin/users/:id/enable', () => {
  it('200 enables user', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${TARGET_USER_ID}/enable`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('enabled');
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'enable_user' })
    );
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/users/:id/grant-admin
// ---------------------------------------------------------------------------
describe('POST /api/admin/users/:id/grant-admin', () => {
  it('200 grants admin access', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${TARGET_USER_ID}/grant-admin`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('granted');
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'grant_platform_admin' })
    );
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/users/:id/revoke-admin
// ---------------------------------------------------------------------------
describe('POST /api/admin/users/:id/revoke-admin', () => {
  it('200 revokes admin access', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${TARGET_USER_ID}/revoke-admin`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('revoked');
  });

  it('400 blocks self-revoke', async () => {
    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/users/${ADMIN_USER_ID}/revoke-admin`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: {},
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.code).toBe('SELF_REVOKE');
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/revenue
// ---------------------------------------------------------------------------
describe('GET /api/admin/revenue', () => {
  it('200 returns revenue analytics', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ month: '2025-01-01', donation_count: '10', donation_volume: '5000', platform_fees: '145' }]))
      .mockResolvedValueOnce(mockQueryResult([{ status: 'active', count: '5' }]))
      .mockResolvedValueOnce(mockQueryResult([{ id: 'org-1', name: 'Top Org', donation_count: '20', donation_volume: '10000' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/revenue',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.monthlyRevenue).toHaveLength(1);
    expect(body.data.subscriptions).toHaveLength(1);
    expect(body.data.topOrganizations).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/audit-logs
// ---------------------------------------------------------------------------
describe('GET /api/admin/audit-logs', () => {
  it('200 returns paginated audit logs', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([
        { id: 'log-1', admin_user_id: ADMIN_USER_ID, admin_email: 'admin@test.com', action: 'suspend_organization' },
      ]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/audit-logs',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it('200 filters by action', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{ id: 'log-1' }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/audit-logs?action=suspend_organization',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain('suspend_organization');
  });

  it('200 filters by targetType', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/audit-logs?targetType=user',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain('user');
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/system/health
// ---------------------------------------------------------------------------
describe('GET /api/admin/system/health', () => {
  it('200 returns system health data', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult());
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{ table_name: 'users', row_count: '50' }]));
    Object.defineProperty(mockPool, 'totalCount', { value: 10, configurable: true });
    Object.defineProperty(mockPool, 'idleCount', { value: 8, configurable: true });
    Object.defineProperty(mockPool, 'waitingCount', { value: 0, configurable: true });

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/system/health',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.database.healthy).toBeDefined();
    expect(body.data.uptime).toBeDefined();
    expect(body.data.memory).toBeDefined();
    expect(body.data.tables).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/verifications
// ---------------------------------------------------------------------------
describe('GET /api/admin/verifications', () => {
  it('200 returns verification queue with default pending status', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{
        id: 'v-1',
        organization_id: ORG_ID,
        status: 'pending',
        submitted_at: '2025-01-01',
        reviewed_at: null,
        rejection_reason: null,
        notes: null,
        documents_submitted: null,
        irs_verified: false,
        created_at: '2025-01-01',
        org_name: 'Test Org',
        verification_status: 'pending',
        onboarding_data: { orgProfile: { name: 'Test' } },
        onboarding_completed_at: '2025-01-01',
        leader_title: 'CEO',
        leader_first_name: 'John',
        leader_last_name: 'Doe',
        leader_email: 'john@test.com',
        leader_phone: null,
      }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/verifications',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].organizationName).toBe('Test Org');
    expect(body.data[0].leadership.firstName).toBe('John');
    expect(body.meta.total).toBe(1);
  });

  it('200 filters by status', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/verifications?status=verified',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain('verified');
  });
});

// ---------------------------------------------------------------------------
// POST /api/admin/verifications/:orgId/review
// ---------------------------------------------------------------------------
describe('POST /api/admin/verifications/:orgId/review', () => {
  it('200 approves verification', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult()) // update verification
      .mockResolvedValueOnce(mockQueryResult()); // update org

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/verifications/${ORG_ID}/review`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { action: 'approve' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('approved');
  });

  it('200 rejects verification with reason', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult())
      .mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/verifications/${ORG_ID}/review`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { action: 'reject', rejectionReason: 'Missing docs' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.message).toContain('rejected');
  });

  it('200 requests more info', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult())
      .mockResolvedValueOnce(mockQueryResult());

    const res = await app.inject({
      method: 'POST',
      url: `/api/admin/verifications/${ORG_ID}/review`,
      headers: { Authorization: `Bearer ${adminToken()}`, 'Content-Type': 'application/json' },
      payload: { action: 'request_info', notes: 'Need EIN docs' },
    });

    expect(res.statusCode).toBe(200);
    expect(logAdminAction).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'verification_request_info' })
    );
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/donations
// ---------------------------------------------------------------------------
describe('GET /api/admin/donations', () => {
  it('200 returns paginated donations', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{
        id: 'd-1',
        amount: '100.00',
        status: 'completed',
        donor_name: 'Jane Doe',
        donor_email: 'jane@test.com',
        org_name: 'Test Org',
        payment_method: 'card',
        created_at: '2025-01-01',
      }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/donations',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it('200 filters by organizationId', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: `/api/admin/donations?organizationId=${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockPool.query.mock.calls[0][1]).toContain(ORG_ID);
  });

  it('200 filters by status and amount range', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/donations?status=completed&minAmount=100&maxAmount=500',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/donations/:id
// ---------------------------------------------------------------------------
describe('GET /api/admin/donations/:id', () => {
  it('200 returns donation detail', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{
      id: 'd-1',
      amount: '250.00',
      status: 'completed',
      donor_first_name: 'Jane',
      donor_last_name: 'Doe',
      donor_email: 'jane@test.com',
      org_name: 'Test Org',
      stripe_payment_id: 'pi_123',
    }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/donations/d-1',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe('d-1');
  });

  it('404 when donation not found', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/donations/nonexistent',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/events
// ---------------------------------------------------------------------------
describe('GET /api/admin/events', () => {
  it('200 returns paginated events', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{
        id: 'e-1',
        name: 'Gala',
        start_date: '2025-06-01',
        end_date: '2025-06-01',
        venue_name: 'Hall A',
        is_virtual: false,
        status: 'published',
        org_name: 'Test Org',
        attendee_count: '50',
        tickets_sold: '45',
      }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/events',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/events/:id
// ---------------------------------------------------------------------------
describe('GET /api/admin/events/:id', () => {
  it('200 returns event detail', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([{
      id: 'e-1',
      name: 'Gala',
      org_name: 'Test Org',
      attendee_count: '50',
      tickets_sold: '45',
    }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/events/e-1',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe('e-1');
  });

  it('404 when event not found', async () => {
    mockPool.query.mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/events/nonexistent',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// GET /api/admin/contacts
// ---------------------------------------------------------------------------
describe('GET /api/admin/contacts', () => {
  it('200 returns paginated contacts', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '1' }]))
      .mockResolvedValueOnce(mockQueryResult([{
        id: 'c-1',
        first_name: 'Jane',
        last_name: 'Doe',
        email: 'jane@test.com',
        org_name: 'Test Org',
        donor_status: 'active',
        total_given: '1000',
        total_gifts: '5',
      }]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/contacts',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it('200 filters by organizationId', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: `/api/admin/contacts?organizationId=${ORG_ID}`,
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 filters by search', async () => {
    mockPool.query
      .mockResolvedValueOnce(mockQueryResult([{ total: '0' }]))
      .mockResolvedValueOnce(mockQueryResult([]));

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/contacts?search=jane',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});
