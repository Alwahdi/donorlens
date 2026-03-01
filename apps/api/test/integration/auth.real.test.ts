/**
 * Auth Real Integration Tests
 *
 * Tests auth middleware behavior with real DB (tenant context, org membership).
 * Register/login/refresh are Supabase-dependent and stay mocked.
 * This tests: token validation, tenant context resolution, permission enforcement.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import {
  createTestToken,
  createExpiredToken,
  createInvalidSignatureToken,
} from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedUser } from '../helpers/database.helper.js';

let app: FastifyInstance;
let orgId: string;
let userId: string;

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
});

describe('Auth middleware with real tenant context', () => {
  it('401 with no token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/contacts' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const token = createExpiredToken({ sub: userId, organizationId: orgId, role: 'owner' });
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with invalid signature', async () => {
    const token = createInvalidSignatureToken({
      sub: userId,
      organizationId: orgId,
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 with valid token + real org membership', async () => {
    const token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    expect(res.statusCode).toBe(200);
  });

  it('403 when user is not a member of the org in token', async () => {
    // Create a token claiming membership in a non-existent org (must be valid UUID)
    const token = createTestToken({
      sub: userId,
      organizationId: '00000000-0000-0000-0000-000000000000',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    expect(res.statusCode).toBe(403);
  });
});

describe('RBAC with real tenant context', () => {
  it('viewer can read contacts', async () => {
    const viewer = await seedUser(orgId, { role: 'viewer', email: 'viewer@example.com' });
    const token = createTestToken({ sub: viewer.id, organizationId: orgId, role: 'viewer' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    expect(res.statusCode).toBe(200);
  });

  it('viewer cannot create contacts', async () => {
    const viewer = await seedUser(orgId, { role: 'viewer', email: 'viewer2@example.com' });
    const token = createTestToken({ sub: viewer.id, organizationId: orgId, role: 'viewer' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `idem-${Date.now()}`,
      },
      body: JSON.stringify({ firstName: 'Test' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('member can create contacts', async () => {
    const member = await seedUser(orgId, { role: 'member', email: 'member@example.com' });
    const token = createTestToken({ sub: member.id, organizationId: orgId, role: 'member' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': `idem-${Date.now()}`,
      },
      body: JSON.stringify({ firstName: 'New', lastName: 'Contact' }),
    });
    expect(res.statusCode).toBe(201);
  });
});

describe('Multi-org membership isolation', () => {
  it('user with membership in org A cannot access org B data', async () => {
    const { org: orgB } = await seedFullOrg({ orgName: 'Org B' });

    // Token claims org B but user only has membership in org A
    const token = createTestToken({ sub: userId, organizationId: orgB.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    expect(res.statusCode).toBe(403);
  });
});
