/**
 * Organizations Real Integration Tests
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, seedUser, truncateAllTables } from '../helpers/database.helper.js';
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

describe('GET /api/organizations', () => {
  it('returns organizations for the current tenant', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/organizations' });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/organizations/:id', () => {
  it('returns the org details', async () => {
    const res = await app.inject({
      method: 'GET',
      url: `/api/organizations/${orgId}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(orgId);
  });
});

describe('PUT /api/organizations/:id', () => {
  it('updates the organization', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${orgId}`,
      headers: authHeaders(),
      body: JSON.stringify({ name: 'Updated Org Name' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name FROM organizations WHERE id = $1', [orgId]);
    expect(dbResult.rows[0].name).toBe('Updated Org Name');
  });
});

describe('Tenant isolation', () => {
  it('viewer role can read but not update', async () => {
    const { org: org2 } = await seedFullOrg({ orgName: 'Org 2' });
    const viewer = await seedUser(org2.id, { role: 'viewer', email: 'viewer@example.com' });

    const viewerToken = createTestToken({
      sub: viewer.id,
      organizationId: org2.id,
      role: 'viewer',
    });

    // Viewer can read
    const readRes = await app.inject({
      method: 'GET',
      url: `/api/organizations/${org2.id}`,
      headers: { Authorization: `Bearer ${viewerToken}`, 'Content-Type': 'application/json' },
    });
    expect(readRes.statusCode).toBe(200);

    // Viewer cannot update (needs ORG_UPDATE permission)
    const updateRes = await app.inject({
      method: 'PUT',
      url: `/api/organizations/${org2.id}`,
      headers: { Authorization: `Bearer ${viewerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Hacked' }),
    });
    expect(updateRes.statusCode).toBe(403);
  });
});
