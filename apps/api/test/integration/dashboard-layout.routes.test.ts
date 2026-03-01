/**
 * Dashboard Layout Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

vi.mock('../../src/modules/dashboard-layout/repository.js', () => ({
  findLayout: vi.fn(),
  upsertLayout: vi.fn(),
  deleteLayout: vi.fn(),
}));

vi.mock('../../src/infrastructure/database/kysely.js', () => ({
  db: {},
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

import { findLayout, upsertLayout, deleteLayout } from '../../src/modules/dashboard-layout/repository.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockFindLayout = findLayout as ReturnType<typeof vi.fn>;
const mockUpsertLayout = upsertLayout as ReturnType<typeof vi.fn>;
const mockDeleteLayout = deleteLayout as ReturnType<typeof vi.fn>;

const ORG_ID = 'test-org-id';
const USER_ID = 'user-1';

const mockSavedLayout = {
  id: 'layout-uuid-1',
  userId: USER_ID,
  organizationId: ORG_ID,
  name: 'default',
  widgets: [
    { id: 'w1', type: 'kpi-revenue', x: 0, y: 0, w: 3, h: 1 },
    { id: 'w2', type: 'kpi-donors', x: 3, y: 0, w: 3, h: 1 },
  ],
  globalFilters: {},
  isDefault: false,
  createdAt: new Date(),
  updatedAt: new Date(),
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

const ownerToken = () => createTestToken({ sub: USER_ID, organizationId: ORG_ID, role: 'owner' });

describe('GET /api/dashboard/layout', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/layout' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/layout',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns default layout when none saved', async () => {
    mockFindLayout.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/layout',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.isDefault).toBe(true);
    expect(body.data.widgets.length).toBeGreaterThan(0);
    expect(body.data.id).toBe('default');
  });

  it('200 returns saved layout', async () => {
    mockFindLayout.mockResolvedValueOnce(mockSavedLayout);

    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/layout',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.id).toBe('layout-uuid-1');
    expect(body.data.widgets).toHaveLength(2);
    expect(body.data.isDefault).toBe(false);
  });
});

describe('PUT /api/dashboard/layout', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ widgets: [], globalFilters: {} }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 saves layout', async () => {
    const widgets = [{ id: 'w1', type: 'kpi-revenue', x: 0, y: 0, w: 3, h: 1 }];
    mockUpsertLayout.mockResolvedValueOnce({
      ...mockSavedLayout,
      widgets,
    });

    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ widgets, globalFilters: {} }),
    });

    expect(res.statusCode).toBe(200);
    expect(mockUpsertLayout).toHaveBeenCalledWith(USER_ID, ORG_ID, widgets, {});
  });

  it('422 rejects invalid widget type', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        widgets: [{ id: 'w1', type: 'invalid-widget', x: 0, y: 0, w: 3, h: 1 }],
        globalFilters: {},
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 rejects more than 30 widgets', async () => {
    const widgets = Array.from({ length: 31 }, (_, i) => ({
      id: `w${i}`,
      type: 'kpi-revenue',
      x: 0,
      y: i,
      w: 3,
      h: 1,
    }));

    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ widgets, globalFilters: {} }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 rejects out-of-bounds widget position', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        widgets: [{ id: 'w1', type: 'kpi-revenue', x: 15, y: 0, w: 3, h: 1 }],
        globalFilters: {},
      }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 rejects widget width > 12', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/dashboard/layout',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        widgets: [{ id: 'w1', type: 'kpi-revenue', x: 0, y: 0, w: 13, h: 1 }],
        globalFilters: {},
      }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('POST /api/dashboard/layout/reset', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/dashboard/layout/reset',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 resets to default layout', async () => {
    mockDeleteLayout.mockResolvedValueOnce({ numDeletedRows: 1n });

    const res = await app.inject({
      method: 'POST',
      url: '/api/dashboard/layout/reset',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.isDefault).toBe(true);
    expect(body.data.id).toBe('default');
    expect(mockDeleteLayout).toHaveBeenCalledWith(USER_ID, ORG_ID);
  });
});
