/**
 * Saved Views Real Integration Tests
 *
 * Tests saved view CRUD, reordering, and user isolation against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedSavedView,
  seedUser,
} from '../helpers/database.helper.js';
import { pool } from '../../src/infrastructure/database/client.js';

let app: FastifyInstance;
let orgId: string;
let userId: string;
let token: string;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg();
  orgId = org.id;
  userId = owner.id;
  token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
});

const authHeaders = () => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

// =============================================================================
// List Views
// =============================================================================

describe('GET /api/views', () => {
  it('returns empty list for module with no views', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/views?module=donors',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('returns views filtered by module', async () => {
    await seedSavedView(userId, orgId, { module: 'donors', name: 'Active donors' });
    await seedSavedView(userId, orgId, { module: 'campaigns', name: 'Active campaigns' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/views?module=donors',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const data = res.json().data;
    expect(data).toHaveLength(1);
    expect(data[0].name).toBe('Active donors');
  });

  it('rejects invalid module name', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/views?module=invalid',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(422);
  });
});

// =============================================================================
// Create View
// =============================================================================

describe('POST /api/views', () => {
  it('creates a view and returns it', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/views',
      headers: authHeaders(),
      payload: {
        module: 'donors',
        name: 'High Value Donors',
        state: { globalFilter: 'high', sorting: [{ id: 'totalGiven', desc: true }] },
        icon: 'star',
        color: 'blue',
      },
    });

    expect(res.statusCode).toBe(201);
    const view = res.json().data;
    expect(view.name).toBe('High Value Donors');
    expect(view.module).toBe('donors');
    expect(view.icon).toBe('star');
  });
});

// =============================================================================
// Update View
// =============================================================================

describe('PUT /api/views/:viewId', () => {
  it('updates view name and state', async () => {
    const view = await seedSavedView(userId, orgId, { module: 'donors', name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/views/${view.id}`,
      headers: authHeaders(),
      payload: { name: 'New Name', state: { globalFilter: 'updated' } },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.name).toBe('New Name');
  });
});

// =============================================================================
// Delete View
// =============================================================================

describe('DELETE /api/views/:viewId', () => {
  it('deletes a view', async () => {
    const view = await seedSavedView(userId, orgId, { module: 'donors', name: 'To Delete' });

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/views/${view.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.deleted).toBe(true);

    const dbCheck = await pool.query('SELECT id FROM saved_views WHERE id = $1', [view.id]);
    expect(dbCheck.rows).toHaveLength(0);
  });
});

// =============================================================================
// Reorder Views
// =============================================================================

describe('POST /api/views/reorder', () => {
  it('reorders views and updates sort_order', async () => {
    const v1 = await seedSavedView(userId, orgId, {
      module: 'donors',
      name: 'View A',
      sortOrder: 0,
    });
    const v2 = await seedSavedView(userId, orgId, {
      module: 'donors',
      name: 'View B',
      sortOrder: 1,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/views/reorder',
      headers: authHeaders(),
      payload: { module: 'donors', viewIds: [v2.id, v1.id] },
    });

    expect(res.statusCode).toBe(200);

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/views?module=donors',
      headers: authHeaders(),
    });
    const views = listRes.json().data;
    expect(views[0].id).toBe(v2.id);
    expect(views[1].id).toBe(v1.id);
  });
});

// =============================================================================
// User-Scoped Isolation
// =============================================================================

describe('User isolation', () => {
  it('user B cannot see user A views', async () => {
    await seedSavedView(userId, orgId, { module: 'donors', name: 'Owner View' });

    const userB = await seedUser(orgId, { email: 'memberb@example.com', role: 'member' });
    const tokenB = createTestToken({ sub: userB.id, organizationId: orgId, role: 'member' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/views?module=donors',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});

// =============================================================================
// Tenant Isolation
// =============================================================================

describe('Tenant isolation', () => {
  it('views from another org are not visible', async () => {
    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedSavedView(owner2.id, org2.id, { module: 'donors', name: 'Other Org View' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/views?module=donors',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});
