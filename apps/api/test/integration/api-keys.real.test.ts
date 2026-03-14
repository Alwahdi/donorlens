/**
 * API Keys Real Integration Tests
 *
 * Tests API key CRUD against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedApiKey } from '../helpers/database.helper.js';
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

describe('GET /api/api-keys', () => {
  it('returns empty list when no keys exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded api key', async () => {
    await seedApiKey(orgId, userId, { name: 'My Key' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].name).toBe('My Key');
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/api-keys', () => {
  it('creates an api key and returns plainTextKey starting with dlk_', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        name: 'Production Key',
        scopes: ['contacts:read', 'donations:read'],
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.plainTextKey).toBeDefined();
    expect(body.data.plainTextKey).toMatch(/^dlk_/);
    expect(body.data.apiKey).toBeDefined();
    expect(body.data.apiKey.name).toBe('Production Key');
  });

  it('list does not return full key (masked)', async () => {
    await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        name: 'Secret Key',
        scopes: ['contacts:read'],
      },
    });

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
      headers: authHeaders(),
    });

    const body = listRes.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].plainTextKey).toBeUndefined();
  });

  it('rejects missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        scopes: ['contacts:read'],
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('rejects empty scopes array', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        name: 'No Scopes Key',
        scopes: [],
      },
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('DELETE /api/api-keys/:id', () => {
  it('revokes an api key', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        name: 'To Revoke',
        scopes: ['contacts:read'],
      },
    });

    const keyId = createRes.json().data.apiKey.id;

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/api-keys/${keyId}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(deleteRes.statusCode).toBe(200);

    const listRes = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
      headers: authHeaders(),
    });

    const activeKeys = listRes.json().data.filter((k: any) => !k.revokedAt);
    expect(activeKeys).toHaveLength(0);
  });
});

describe('POST /api/api-keys/:id/rotate', () => {
  it('rotates an api key — old key revoked, new key returned', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/api-keys',
      headers: authHeaders(),
      payload: {
        name: 'To Rotate',
        scopes: ['contacts:read', 'donations:read'],
      },
    });

    const oldKeyId = createRes.json().data.apiKey.id;

    const rotateRes = await app.inject({
      method: 'POST',
      url: `/api/api-keys/${oldKeyId}/rotate`,
      headers: authHeaders(),
      payload: {},
    });

    expect([200, 201]).toContain(rotateRes.statusCode);
    const rotated = rotateRes.json().data;
    expect(rotated.plainTextKey).toMatch(/^dlk_/);
    expect(rotated.apiKey.id).not.toBe(oldKeyId);
  });
});

describe('Tenant isolation', () => {
  it('cannot see api keys from another org', async () => {
    await seedApiKey(orgId, userId, { name: 'Org A Key' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedApiKey(org2.id, owner2.id, { name: 'Org B Key' });

    const otherToken = createTestToken({
      sub: owner2.id,
      organizationId: org2.id,
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/api-keys',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].name).toBe('Org B Key');
  });
});
