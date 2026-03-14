/**
 * Webhooks Real Integration Tests
 *
 * Tests webhook endpoint CRUD against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedWebhookEndpoint } from '../helpers/database.helper.js';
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

describe('GET /api/webhooks', () => {
  it('returns empty list when no webhooks exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded webhook with masked secret', async () => {
    await seedWebhookEndpoint(orgId, {
      url: 'https://example.com/hook',
      secret: 'whsec_verylongsecretvalue123',
      events: ['donation.created'],
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].secret).toContain('...');
    expect(body.data[0].secret).not.toBe('whsec_verylongsecretvalue123');
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks',
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/webhooks', () => {
  it('creates a webhook endpoint', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      headers: authHeaders(),
      payload: {
        url: 'https://myapp.example.com/webhook',
        events: ['donation.created', 'contact.created'],
        description: 'Test webhook',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();
    expect(body.data.url).toBe('https://myapp.example.com/webhook');
  });

  it('rejects non-https url', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      headers: authHeaders(),
      payload: {
        url: 'http://insecure.example.com/webhook',
        events: ['donation.created'],
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('rejects empty events array', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks',
      headers: authHeaders(),
      payload: {
        url: 'https://example.com/webhook',
        events: [],
      },
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/webhooks/:id', () => {
  it('returns a specific webhook', async () => {
    const wh = await seedWebhookEndpoint(orgId, {
      url: 'https://specific.example.com/hook',
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/webhooks/${wh.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.id).toBe(wh.id);
  });

  it('returns null for nonexistent webhook', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });

    // getById returns null, route wraps it in sendSuccess → 200 with null data
    expect(res.statusCode).toBe(200);
    expect(res.json().data).toBeNull();
  });
});

describe('PATCH /api/webhooks/:id', () => {
  it('updates a webhook endpoint', async () => {
    const wh = await seedWebhookEndpoint(orgId);

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/webhooks/${wh.id}`,
      headers: authHeaders(),
      payload: {
        description: 'Updated description',
        enabled: false,
      },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.description).toBe('Updated description');
  });
});

describe('DELETE /api/webhooks/:id', () => {
  it('deletes a webhook endpoint', async () => {
    const wh = await seedWebhookEndpoint(orgId);

    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/webhooks/${wh.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(deleteRes.statusCode).toBe(200);
    expect(deleteRes.json().data.deleted).toBe(true);

    // After deletion, getById returns null wrapped in sendSuccess → 200
    const getRes = await app.inject({
      method: 'GET',
      url: `/api/webhooks/${wh.id}`,
      headers: authHeaders(),
    });

    expect(getRes.statusCode).toBe(200);
    expect(getRes.json().data).toBeNull();
  });
});

describe('GET /api/webhooks/:id/deliveries', () => {
  it('returns empty deliveries for a new endpoint', async () => {
    const wh = await seedWebhookEndpoint(orgId);

    const res = await app.inject({
      method: 'GET',
      url: `/api/webhooks/${wh.id}/deliveries`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('404 for deliveries of nonexistent endpoint', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks/00000000-0000-0000-0000-000000000000/deliveries',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/webhooks/:id/test', () => {
  it('sends a test payload to an endpoint', async () => {
    const wh = await seedWebhookEndpoint(orgId, {
      url: 'https://httpbin.org/post',
    });

    const res = await app.inject({
      method: 'POST',
      url: `/api/webhooks/${wh.id}/test`,
      headers: { Authorization: `Bearer ${token}` },
    });

    // May succeed or fail depending on external service, but should not 404
    expect([200, 201, 500]).toContain(res.statusCode);
  });

  it('404 for test on nonexistent endpoint', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/webhooks/00000000-0000-0000-0000-000000000000/test',
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('Tenant isolation', () => {
  it('cannot see webhooks from another org', async () => {
    await seedWebhookEndpoint(orgId, { url: 'https://org-a.example.com/hook' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedWebhookEndpoint(org2.id, { url: 'https://org-b.example.com/hook' });

    const otherToken = createTestToken({
      sub: owner2.id,
      organizationId: org2.id,
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/webhooks',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].url).toBe('https://org-b.example.com/hook');
  });
});
