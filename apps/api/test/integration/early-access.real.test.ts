/**
 * Early Access Real Integration Tests
 *
 * Tests early access submission (public) and admin management against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedPlatformAdmin } from '../helpers/database.helper.js';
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

describe('POST /api/early-access', () => {
  it('submits an email (public, no auth)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/early-access',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'interested@example.com' },
    });

    expect(res.statusCode).toBe(201);

    const dbResult = await pool.query(`SELECT * FROM early_access_requests WHERE email = $1`, [
      'interested@example.com',
    ]);
    expect(dbResult.rows).toHaveLength(1);
  });

  it('handles duplicate email gracefully', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/early-access',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'dup@example.com' },
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/early-access',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'dup@example.com' },
    });

    // Should not error — ON CONFLICT DO NOTHING
    expect(res.statusCode).toBe(201);

    const dbResult = await pool.query(`SELECT * FROM early_access_requests WHERE email = $1`, [
      'dup@example.com',
    ]);
    expect(dbResult.rows).toHaveLength(1);
  });
});

describe('GET /api/admin/early-access', () => {
  it('returns submissions for platform admin', async () => {
    await seedPlatformAdmin(userId);

    await app.inject({
      method: 'POST',
      url: '/api/early-access',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'admin-test@example.com' },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/early-access',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('403 for non-admin user', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/admin/early-access',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(403);
  });
});

describe('DELETE /api/admin/early-access/:id', () => {
  it('deletes a request as platform admin', async () => {
    await seedPlatformAdmin(userId);

    await app.inject({
      method: 'POST',
      url: '/api/early-access',
      headers: { 'Content-Type': 'application/json' },
      payload: { email: 'deleteme@example.com' },
    });

    const dbResult = await pool.query(`SELECT id FROM early_access_requests WHERE email = $1`, [
      'deleteme@example.com',
    ]);
    const requestId = dbResult.rows[0].id;

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/admin/early-access/${requestId}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const afterDelete = await pool.query(`SELECT * FROM early_access_requests WHERE id = $1`, [
      requestId,
    ]);
    expect(afterDelete.rows).toHaveLength(0);
  });
});
