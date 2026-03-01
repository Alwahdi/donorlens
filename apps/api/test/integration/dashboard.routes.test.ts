/**
 * Dashboard Routes Integration Tests
 *
 * Tests the /api/dashboard/stats endpoint.
 * DB queries are mocked at the Kysely level.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import Fastify from 'fastify';
import {
  createTestToken,
  createExpiredToken,
  TEST_JWT_SECRET,
  TEST_JWT_ISSUER,
} from '../helpers/auth.helper.js';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';

// Mock tenant context
vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth required'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/database/kysely.js', () => {
  const chain: Record<string, any> = {};
  const methods = ['selectFrom', 'where', 'select', 'orderBy', 'limit', 'groupBy'];
  for (const m of methods) chain[m] = vi.fn().mockReturnValue(chain);
  chain.execute = vi.fn().mockResolvedValue([]);
  chain.executeTakeFirstOrThrow = vi.fn().mockResolvedValue({
    active: 10,
    newThisMonth: 3,
    newLastMonth: 2,
    thisMonth: 5000,
    lastMonth: 4000,
    total: 50000,
    count: 5,
  });
  return {
    db: { selectFrom: vi.fn().mockReturnValue(chain) },
  };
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

import { dashboardRoutes } from '../../src/modules/dashboard/routes.js';
import { cache } from '../../src/infrastructure/cache/redis.js';

const mockCache = cache as Record<string, ReturnType<typeof vi.fn>>;

let app: FastifyInstance;

async function buildDashboardTestApp() {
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
  await a.register(dashboardRoutes);
  await a.ready();
  return a;
}

describe('Dashboard Routes', () => {
  beforeAll(async () => {
    app = await buildDashboardTestApp();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /api/dashboard/stats', () => {
    it('returns 200 with stats data for authenticated user', async () => {
      const token = createTestToken();
      const res = await app.inject({
        method: 'GET',
        url: '/api/dashboard/stats',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(res.statusCode).toBe(200);
      const body = JSON.parse(res.body);
      expect(body.success).toBe(true);
      expect(body.data).toHaveProperty('donors');
      expect(body.data).toHaveProperty('revenue');
      expect(body.data).toHaveProperty('campaigns');
      expect(body.data).toHaveProperty('events');
      expect(body.data).toHaveProperty('charts');
    });

    it('uses cache with 5-minute TTL', async () => {
      const token = createTestToken();
      await app.inject({
        method: 'GET',
        url: '/api/dashboard/stats',
        headers: { Authorization: `Bearer ${token}` },
      });

      expect(mockCache.getOrSet).toHaveBeenCalledWith(
        expect.stringContaining('dashboard:stats:'),
        expect.any(Function),
        300
      );
    });

    it('returns 401 for unauthenticated requests', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/api/dashboard/stats',
      });
      expect(res.statusCode).toBe(401);
    });

    it('returns 401 for expired tokens', async () => {
      const token = createExpiredToken();
      const res = await app.inject({
        method: 'GET',
        url: '/api/dashboard/stats',
        headers: { Authorization: `Bearer ${token}` },
      });
      expect(res.statusCode).toBe(401);
    });

    it('returns cached data without re-computing on cache hit', async () => {
      const cachedStats = {
        donors: { active: 50, newThisMonth: 10, trendPct: 25 },
        revenue: { total: 100000, thisMonth: 15000, lastMonth: 12000, trendPct: 25 },
        campaigns: { active: 3 },
        events: { upcoming: 2 },
        charts: { monthlyRevenue: [], campaignBreakdown: [], donorSegments: [] },
      };
      mockCache.getOrSet.mockResolvedValueOnce(cachedStats);

      const token = createTestToken();
      const res = await app.inject({
        method: 'GET',
        url: '/api/dashboard/stats',
        headers: { Authorization: `Bearer ${token}` },
      });

      const body = JSON.parse(res.body);
      expect(body.data.donors.active).toBe(50);
      expect(body.data.revenue.total).toBe(100000);
    });
  });
});
