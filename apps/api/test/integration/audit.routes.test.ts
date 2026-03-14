/**
 * Audit Log Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import Fastify, { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {
    selectFrom: vi.fn(() => ({
      where: vi.fn().mockReturnThis(),
      $if: vi.fn().mockReturnThis(),
      select: vi.fn(() => ({
        executeTakeFirst: vi.fn().mockResolvedValue({ count: 0 }),
      })),
    })),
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

vi.mock('../../src/infrastructure/auth/permissions.js', () => ({
  requirePermission: () => async () => {},
  Permission: {
    AUDIT_READ: 'AUDIT_READ',
    ANALYTICS_EXPORT: 'ANALYTICS_EXPORT',
  },
}));

const mockQuery = vi.fn().mockResolvedValue([]);
const mockGetActivitySummary = vi.fn().mockResolvedValue({
  totalActions: 0,
  byAction: {},
  byResourceType: {},
  topUsers: [],
});

vi.mock('../../src/infrastructure/audit/service.js', () => ({
  auditLog: {
    query: mockQuery,
    getActivitySummary: mockGetActivitySummary,
  },
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { DomainError } from '../../src/infrastructure/errors/index.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';

const ORG_ID = 'test-org-id';
const USER_ID = 'test-user-id';

let app: FastifyInstance;

async function buildLocalTestApp(): Promise<FastifyInstance> {
  const server = Fastify({ logger: false });

  server.addHook(
    'onRequest',
    createAuthMiddleware({
      secret: TEST_JWT_SECRET,
      issuer: TEST_JWT_ISSUER,
      publicPaths: [],
    })
  );

  server.setErrorHandler((error, _request, reply) => {
    if (DomainError.isDomainError(error)) {
      const de = error as DomainError;
      return reply.status(de.statusCode).send(de.toResponse());
    }
    if (error.name === 'ZodError' || (error as any).issues) {
      return reply.status(422).send({
        error: {
          message: 'Validation failed',
          code: 'VALIDATION_ERROR',
          issues: (error as any).issues,
        },
      });
    }
    const statusCode = (error as any).statusCode;
    if (statusCode && statusCode >= 400 && statusCode < 500) {
      return reply
        .status(statusCode)
        .send({ error: { message: error.message, code: 'HTTP_ERROR' } });
    }
    return reply.status(500).send({ error: { message: error.message, code: 'INTERNAL_ERROR' } });
  });

  const { auditLogRoutes } = await import('../../src/modules/audit/routes.js');
  await server.register(auditLogRoutes);
  await server.ready();
  return server;
}

const ownerToken = () => createTestToken({ sub: USER_ID, organizationId: ORG_ID, role: 'owner' });

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

describe('GET /api/audit-logs', () => {
  it('returns 401 without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/audit-logs' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with paginated data', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        action: 'create',
        resourceType: 'contact',
        userId: USER_ID,
        createdAt: new Date().toISOString(),
      },
      {
        id: 'log-2',
        action: 'update',
        resourceType: 'donation',
        userId: USER_ID,
        createdAt: new Date().toISOString(),
      },
    ];
    mockQuery.mockResolvedValueOnce(mockLogs);

    const { db } = await import('../../src/infrastructure/database/kysely.js');
    const mockExecuteTakeFirst = vi.fn().mockResolvedValue({ count: 2 });
    (db.selectFrom as ReturnType<typeof vi.fn>).mockReturnValue({
      where: vi.fn().mockReturnThis(),
      $if: vi.fn().mockReturnThis(),
      select: vi.fn(() => ({ executeTakeFirst: mockExecuteTakeFirst })),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.meta).toBeDefined();
    expect(body.meta.total).toBe(2);
    expect(body.meta.page).toBe(1);
  });

  it('passes filter params to service', async () => {
    mockQuery.mockResolvedValueOnce([]);

    const { db } = await import('../../src/infrastructure/database/kysely.js');
    (db.selectFrom as ReturnType<typeof vi.fn>).mockReturnValue({
      where: vi.fn().mockReturnThis(),
      $if: vi.fn().mockReturnThis(),
      select: vi.fn(() => ({ executeTakeFirst: vi.fn().mockResolvedValue({ count: 0 }) })),
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs?userId=user-42&resourceType=contact&action=create&page=2&limit=10',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(mockQuery).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: ORG_ID,
        userId: 'user-42',
        resourceType: 'contact',
        action: 'create',
        limit: 10,
        offset: 10,
      })
    );
  });
});

describe('GET /api/audit-logs/summary', () => {
  it('returns 200 with activity summary', async () => {
    const summaryData = {
      totalActions: 150,
      byAction: { create: 50, update: 80, delete: 20 },
      byResourceType: { contact: 100, donation: 50 },
      topUsers: [{ userId: USER_ID, count: 150 }],
    };
    mockGetActivitySummary.mockResolvedValueOnce(summaryData);

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs/summary',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.totalActions).toBe(150);
    expect(body.data.byAction).toEqual({ create: 50, update: 80, delete: 20 });
    expect(mockGetActivitySummary).toHaveBeenCalledWith(ORG_ID, expect.any(Date), expect.any(Date));
  });
});

describe('GET /api/audit-logs/export', () => {
  it('returns 200 with text/csv content type', async () => {
    const mockLogs = [
      {
        id: 'log-1',
        action: 'create',
        resourceType: 'contact',
        resourceId: 'c-1',
        userId: USER_ID,
        ipAddress: '127.0.0.1',
        createdAt: '2026-01-15T10:00:00.000Z',
      },
    ];
    mockQuery.mockResolvedValueOnce(mockLogs);

    const res = await app.inject({
      method: 'GET',
      url: '/api/audit-logs/export',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('audit-logs.csv');

    const csv = res.body;
    expect(csv).toContain('Date,User,Action,Resource Type,Resource ID,IP Address');
    expect(csv).toContain(USER_ID);
    expect(csv).toContain('create');
    expect(csv).toContain('contact');
  });

  it('returns 401 without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/audit-logs/export' });
    expect(res.statusCode).toBe(401);
  });
});
