/**
 * Sessions Real Integration Tests
 *
 * Tests active session management against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedActiveSession } from '../helpers/database.helper.js';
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

describe('GET /api/sessions', () => {
  it('returns empty list when no sessions exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/sessions',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded sessions', async () => {
    await seedActiveSession(userId, orgId, { browser: 'Chrome', os: 'Windows' });
    await seedActiveSession(userId, orgId, { browser: 'Firefox', os: 'macOS' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/sessions',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/sessions',
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('DELETE /api/sessions/:id', () => {
  it('revokes a specific session', async () => {
    const session = await seedActiveSession(userId, orgId, { browser: 'Chrome' });

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/sessions/${session.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json().data.revoked).toBe(true);

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/sessions',
      headers: authHeaders(),
    });

    expect(listRes.json().data).toHaveLength(0);
  });

  it('404 for nonexistent session', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/sessions/00000000-0000-0000-0000-000000000000',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/sessions/revoke-others', () => {
  it('revokes all sessions except the specified current one', async () => {
    const current = await seedActiveSession(userId, orgId, { browser: 'Chrome' });
    await seedActiveSession(userId, orgId, { browser: 'Firefox' });
    await seedActiveSession(userId, orgId, { browser: 'Safari' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/sessions/revoke-others',
      headers: authHeaders(),
      payload: { currentSessionId: current.id },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.revokedCount).toBe(2);

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/sessions',
      headers: authHeaders(),
    });

    expect(listRes.json().data).toHaveLength(1);
    expect(listRes.json().data[0].id).toBe(current.id);
  });
});

describe('Tenant isolation', () => {
  it('cannot see sessions from another org', async () => {
    await seedActiveSession(userId, orgId, { browser: 'Chrome' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedActiveSession(owner2.id, org2.id, { browser: 'Edge' });

    const otherToken = createTestToken({
      sub: owner2.id,
      organizationId: org2.id,
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/sessions',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
  });
});
