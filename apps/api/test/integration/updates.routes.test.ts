/**
 * App Updates Routes Integration Tests (mocked DB)
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';

// ── Constants ─────────────────────────────────────────────────────────────────

const ADMIN_USER_ID = 'admin-user-id';

// ── Mocks (before imports) ────────────────────────────────────────────────────

vi.mock('../../src/infrastructure/database/index.js', () => {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    clearOrderBy: vi.fn().mockReturnThis(),
    clearLimit: vi.fn().mockReturnThis(),
    clearOffset: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(undefined),
    execute: vi.fn().mockResolvedValue([]),
  };
  return {
    db: {
      selectFrom: vi.fn().mockReturnValue(chain),
      insertInto: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ id: 'new-update-id' }),
      }),
      updateTable: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnThis(),
        where: vi.fn().mockReturnThis(),
        returningAll: vi.fn().mockReturnThis(),
        executeTakeFirst: vi.fn().mockResolvedValue({ id: 'updated-id' }),
      }),
      deleteFrom: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnThis(),
        execute: vi.fn().mockResolvedValue([]),
      }),
    },
  };
});

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
}));

vi.mock('../../src/infrastructure/auth/platform-admin.js', () => ({
  requirePlatformAdmin: async (req: any, reply: any) => {
    const userId = req.user?.id;
    if (userId !== 'admin-user-id') {
      return reply.status(403).send({
        error: { message: 'Forbidden', code: 'PLATFORM_ADMIN_REQUIRED' },
      });
    }
  },
  isPlatformAdmin: vi.fn().mockResolvedValue(false),
  initPlatformAdminCache: vi.fn(),
  seedPlatformAdmins: vi.fn(),
}));

vi.mock('../../src/infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn() },
}));

// ── Imports (after mocks) ─────────────────────────────────────────────────────

import Fastify from 'fastify';
import { createAuthMiddleware } from '../../src/infrastructure/auth/middleware.js';
import { appUpdatesRoutes } from '../../src/modules/updates/routes.js';
import { db } from '../../src/infrastructure/database/index.js';
import { TEST_JWT_SECRET, TEST_JWT_ISSUER } from '../helpers/auth.helper.js';

const mockDb = db as any;

// ── Token Helpers ─────────────────────────────────────────────────────────────

const userToken = () =>
  createTestToken({ sub: 'regular-user-id', email: 'user@example.com', role: 'member' });

const adminToken = () =>
  createTestToken({ sub: ADMIN_USER_ID, email: 'admin@example.com', role: 'owner' });

// ── DB Mock Helpers ───────────────────────────────────────────────────────────

function mockDbSelect(result?: unknown, countResult?: unknown) {
  const chain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    clearOrderBy: vi.fn().mockReturnThis(),
    clearLimit: vi.fn().mockReturnThis(),
    clearOffset: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(countResult ?? { total: 0 }),
    execute: vi.fn().mockResolvedValue(Array.isArray(result) ? result : []),
  };
  mockDb.selectFrom.mockReturnValue(chain);
  return chain;
}

function mockDbInsert(result?: unknown) {
  const chain = {
    values: vi.fn().mockReturnThis(),
    returningAll: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(result ?? { id: 'new-update-id' }),
  };
  mockDb.insertInto.mockReturnValue(chain);
  return chain;
}

function mockDbUpdate(existing: unknown, updated: unknown) {
  const selectChain = {
    selectAll: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    limit: vi.fn().mockReturnThis(),
    offset: vi.fn().mockReturnThis(),
    clearOrderBy: vi.fn().mockReturnThis(),
    clearLimit: vi.fn().mockReturnThis(),
    clearOffset: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(existing),
    execute: vi.fn().mockResolvedValue([]),
  };
  mockDb.selectFrom.mockReturnValue(selectChain);

  const updateChain = {
    set: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    returningAll: vi.fn().mockReturnThis(),
    executeTakeFirst: vi.fn().mockResolvedValue(updated),
  };
  mockDb.updateTable.mockReturnValue(updateChain);
  return { selectChain, updateChain };
}

function mockDbDelete() {
  const chain = {
    where: vi.fn().mockReturnThis(),
    execute: vi.fn().mockResolvedValue([]),
  };
  mockDb.deleteFrom.mockReturnValue(chain);
  return chain;
}

// ── App Setup ─────────────────────────────────────────────────────────────────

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

  await server.register(appUpdatesRoutes);
  await server.ready();
  return server;
}

beforeAll(async () => {
  app = await buildLocalTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ═══════════════════════════════════════════════════════════════════════════════
// USER ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/updates/latest', () => {
  it('returns 401 without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/updates/latest' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with auth', async () => {
    const update = {
      id: 'u1',
      title: 'v2.0 Release',
      content: 'New features',
      type: 'feature',
      status: 'published',
      published_at: new Date().toISOString(),
    };
    const chain = mockDbSelect();
    chain.executeTakeFirst.mockResolvedValueOnce(update);

    const res = await app.inject({
      method: 'GET',
      url: '/api/updates/latest',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ id: 'u1', title: 'v2.0 Release' });
  });

  it('returns 200 with null when no updates exist', async () => {
    const chain = mockDbSelect();
    chain.executeTakeFirst.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'GET',
      url: '/api/updates/latest',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeNull();
  });
});

describe('GET /api/updates', () => {
  it('returns 401 without auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/updates' });
    expect(res.statusCode).toBe(401);
  });

  it('returns 200 with paginated list', async () => {
    const updates = [
      { id: 'u1', title: 'Update 1', status: 'published' },
      { id: 'u2', title: 'Update 2', status: 'published' },
    ];
    const chain = mockDbSelect(updates, { total: 2 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/updates?page=1&limit=10',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.meta).toBeDefined();
    expect(body.meta.total).toBe(2);
    expect(body.meta.page).toBe(1);
  });
});

// ═══════════════════════════════════════════════════════════════════════════════
// ADMIN ROUTES
// ═══════════════════════════════════════════════════════════════════════════════

describe('GET /api/admin/updates', () => {
  it('returns 403 for non-admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/updates',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('returns 200 for admin', async () => {
    const updates = [
      { id: 'u1', title: 'Draft Update', status: 'draft' },
      { id: 'u2', title: 'Published Update', status: 'published' },
    ];
    mockDbSelect(updates, { total: 2 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/updates',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });
});

describe('GET /api/admin/updates/:id', () => {
  it('returns 403 for non-admin', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/updates/u1',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('returns 200 for admin with existing update', async () => {
    const update = { id: 'u1', title: 'Test Update', status: 'draft' };
    const chain = mockDbSelect();
    chain.executeTakeFirst.mockResolvedValueOnce(update);

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/updates/u1',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toMatchObject({ id: 'u1', title: 'Test Update' });
  });

  it('returns 404 when update not found', async () => {
    const chain = mockDbSelect();
    chain.executeTakeFirst.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/updates/nonexistent',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/admin/updates', () => {
  it('returns 403 for non-admin', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/updates',
      headers: {
        Authorization: `Bearer ${userToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: '2.0.0',
        title: 'New Release',
        content: 'Content here',
        type: 'feature',
        status: 'draft',
      }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('returns 200 for admin with valid body', async () => {
    const created = {
      id: 'new-update-id',
      version: '2.0.0',
      title: 'New Release',
      content: 'Content here',
      type: 'feature',
      status: 'draft',
    };
    mockDbInsert(created);

    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/updates',
      headers: {
        Authorization: `Bearer ${adminToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: '2.0.0',
        title: 'New Release',
        content: 'Content here',
        type: 'feature',
        status: 'draft',
      }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ id: 'new-update-id', title: 'New Release' });
  });

  it('returns 422 with invalid body (missing required fields)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/updates',
      headers: {
        Authorization: `Bearer ${adminToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: '' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 with invalid type', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/admin/updates',
      headers: {
        Authorization: `Bearer ${adminToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        version: '1.0.0',
        title: 'Test',
        content: 'Content',
        type: 'invalid-type',
        status: 'draft',
      }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('PUT /api/admin/updates/:id', () => {
  it('returns 403 for non-admin', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/admin/updates/u1',
      headers: {
        Authorization: `Bearer ${userToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Updated Title' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('returns 200 for admin with valid update', async () => {
    const updated = { id: 'u1', title: 'Updated Title', status: 'published' };
    mockDbUpdate({ status: 'draft', published_at: null }, updated);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/admin/updates/u1',
      headers: {
        Authorization: `Bearer ${adminToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Updated Title', status: 'published' }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ id: 'u1', title: 'Updated Title' });
  });

  it('returns 404 when update not found', async () => {
    mockDbUpdate(undefined, undefined);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/admin/updates/nonexistent',
      headers: {
        Authorization: `Bearer ${adminToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ title: 'Updated' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('DELETE /api/admin/updates/:id', () => {
  it('returns 403 for non-admin', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/admin/updates/u1',
      headers: { Authorization: `Bearer ${userToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('returns 200 for admin', async () => {
    mockDbDelete();

    const res = await app.inject({
      method: 'DELETE',
      url: '/api/admin/updates/u1',
      headers: { Authorization: `Bearer ${adminToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toMatchObject({ deleted: true });
  });
});
