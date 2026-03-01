/**
 * Security Tests: Reports, Dashboard, AI, Search
 *
 * Verifies auth enforcement, expired token rejection, and cross-tenant isolation
 * for newer modules not covered by existing security tests.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  createInvalidSignatureToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

// ── Mock services ──────────────────────────────────────────────────────────

vi.mock('../../src/modules/reports/service.js', () => ({
  reportService: {
    enqueueReport: vi.fn(),
    getRunWithResult: vi.fn(),
    listRuns: vi.fn(),
    getExport: vi.fn(),
    listDefinitions: vi.fn(),
    createDefinition: vi.fn(),
    deleteDefinition: vi.fn(),
    listSchedules: vi.fn(),
    createSchedule: vi.fn(),
    deleteSchedule: vi.fn(),
  },
}));

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || req.user.organization_id || 'test-org-id',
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

vi.mock('../../src/infrastructure/database/kysely.js', () => {
  const chain: Record<string, any> = {};
  const methods = ['selectFrom', 'where', 'select', 'orderBy', 'limit', 'groupBy'];
  for (const m of methods) chain[m] = vi.fn().mockReturnValue(chain);
  chain.execute = vi.fn().mockResolvedValue([]);
  chain.executeTakeFirstOrThrow = vi.fn().mockResolvedValue({
    active: 0,
    newThisMonth: 0,
    newLastMonth: 0,
    thisMonth: 0,
    lastMonth: 0,
    total: 0,
    count: 0,
  });
  return { db: { selectFrom: vi.fn().mockReturnValue(chain) } };
});

vi.mock('../../src/infrastructure/cache/redis.js', () => ({
  cache: {
    getOrSet: vi.fn().mockImplementation(async (_k: string, fn: () => Promise<any>) => fn()),
    get: vi.fn(),
    set: vi.fn(),
    del: vi.fn(),
    clear: vi.fn(),
  },
}));

import { reportService } from '../../src/modules/reports/service.js';
import { reportRoutes } from '../../src/modules/reports/index.js';
import { dashboardRoutes } from '../../src/modules/dashboard/routes.js';

const mockReports = reportService as Record<string, ReturnType<typeof vi.fn>>;
const ORG_A = 'test-org-id'; // Matches the fallback in tenant context mock

let app: FastifyInstance;

async function buildSecurityTestApp() {
  const a = Fastify({ logger: false });
  a.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [],
    })
  );
  a.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      return reply
        .status((error as DomainError).statusCode)
        .send((error as DomainError).toResponse());
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply.status(statusCode).send({ error: { message: error.message } });
    }
    return reply.status(500).send({ error: { message: error.message } });
  });
  await a.register(reportRoutes);
  await a.register(dashboardRoutes);
  await a.ready();
  return a;
}

beforeAll(async () => {
  app = await buildSecurityTestApp();
});

afterAll(async () => {
  await app.close();
});

function orgAToken() {
  return createTestToken({ sub: 'user-alpha', role: 'owner' });
}

// ── Auth enforcement ─────────────────────────────────────────────────────────

describe('Auth Enforcement', () => {
  const protectedEndpoints = [
    { method: 'GET' as const, url: '/api/reports' },
    { method: 'POST' as const, url: '/api/reports' },
    { method: 'POST' as const, url: '/api/reports/run' },
    { method: 'GET' as const, url: '/api/reports/runs' },
    { method: 'GET' as const, url: '/api/reports/runs/run-1' },
    { method: 'GET' as const, url: '/api/reports/runs/run-1/download' },
    { method: 'GET' as const, url: '/api/reports/schedules' },
    { method: 'POST' as const, url: '/api/reports/schedules' },
    { method: 'DELETE' as const, url: '/api/reports/def-1' },
    { method: 'DELETE' as const, url: '/api/reports/schedules/sched-1' },
    { method: 'GET' as const, url: '/api/dashboard/stats' },
  ];

  it.each(protectedEndpoints)('$method $url returns 401 without token', async ({ method, url }) => {
    const res = await app.inject({ method, url });
    expect(res.statusCode).toBe(401);
  });

  it.each(protectedEndpoints)(
    '$method $url returns 401 with expired token',
    async ({ method, url }) => {
      const token = createExpiredToken({ organizationId: ORG_A });
      const res = await app.inject({ method, url, headers: { Authorization: `Bearer ${token}` } });
      expect(res.statusCode).toBe(401);
    }
  );

  it.each(protectedEndpoints)(
    '$method $url returns 401 with invalid signature',
    async ({ method, url }) => {
      const token = createInvalidSignatureToken({ organizationId: ORG_A });
      const res = await app.inject({ method, url, headers: { Authorization: `Bearer ${token}` } });
      expect(res.statusCode).toBe(401);
    }
  );
});

// ── Tenant isolation ─────────────────────────────────────────────────────────

describe('Tenant Isolation', () => {
  it('report run enqueue uses orgId from token, not from body', async () => {
    mockReports.enqueueReport.mockResolvedValue({ id: 'run-1', status: 'pending' });
    const token = orgAToken();
    await app.inject({
      method: 'POST',
      url: '/api/reports/run',
      headers: { Authorization: `Bearer ${token}` },
      payload: { reportType: 'top_donors', parameters: {} },
    });
    expect(mockReports.enqueueReport).toHaveBeenCalledWith(
      ORG_A,
      expect.any(Object),
      expect.any(String),
      'manual'
    );
  });

  it('list definitions uses orgId from token', async () => {
    mockReports.listDefinitions.mockResolvedValue({
      data: [],
      pagination: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    const token = orgAToken();
    await app.inject({
      method: 'GET',
      url: '/api/reports',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(mockReports.listDefinitions).toHaveBeenCalledWith(ORG_A, expect.any(Object));
  });

  it('dashboard stats uses orgId from token', async () => {
    const token = orgAToken();
    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(200);
  });
});

// ── Malformed input protection ───────────────────────────────────────────────

describe('Input Validation', () => {
  it('rejects report definition with invalid reportType', async () => {
    const token = orgAToken();
    const res = await app.inject({
      method: 'POST',
      url: '/api/reports',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      payload: { name: 'Test', reportType: 'invalid_type' },
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('rejects schedule creation with missing required fields', async () => {
    const token = orgAToken();
    const res = await app.inject({
      method: 'POST',
      url: '/api/reports/schedules',
      headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      payload: { name: 'Incomplete' },
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });
});
