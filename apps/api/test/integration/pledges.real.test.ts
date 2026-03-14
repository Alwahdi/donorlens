/**
 * Pledges Real Integration Tests
 *
 * Tests pledge CRUD, payments, stats, and reports against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedContact,
  seedPledge,
  seedPledgeInstallment,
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

describe('GET /api/pledges', () => {
  it('returns empty list when no pledges exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded pledges', async () => {
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'Pledger' });
    await seedPledge(orgId, contact.id, { totalAmount: 5000 });
    await seedPledge(orgId, contact.id, { totalAmount: 10000 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('paginates results', async () => {
    const contact = await seedContact(orgId, { firstName: 'Pager', lastName: 'Test' });
    for (let i = 0; i < 5; i++) {
      await seedPledge(orgId, contact.id, { totalAmount: (i + 1) * 100 });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/pledges' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/pledges', () => {
  it('creates a pledge linked to a contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'Bob', lastName: 'Pledger' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/pledges',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: {
        contactId: contact.id,
        totalAmount: 5000,
        schedule: 'monthly',
        startDate: new Date().toISOString().split('T')[0],
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const dbResult = await pool.query('SELECT * FROM pledges WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(Number(dbResult.rows[0].total_amount)).toBe(5000);
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });
});

describe('GET /api/pledges/:id', () => {
  it('returns a specific pledge', async () => {
    const contact = await seedContact(orgId);
    const pledge = await seedPledge(orgId, contact.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/pledges/${pledge.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(pledge.id);
  });

  it('404 for nonexistent pledge', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/pledges/:id', () => {
  it('updates a pledge', async () => {
    const contact = await seedContact(orgId);
    const pledge = await seedPledge(orgId, contact.id, { totalAmount: 1000 });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/pledges/${pledge.id}`,
      headers: authHeaders(),
      payload: { totalAmount: 2000 },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT total_amount FROM pledges WHERE id = $1', [
      pledge.id,
    ]);
    expect(Number(dbResult.rows[0].total_amount)).toBe(2000);
  });
});

describe('DELETE /api/pledges/:id', () => {
  it('soft-deletes a pledge', async () => {
    const contact = await seedContact(orgId);
    const pledge = await seedPledge(orgId, contact.id);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/pledges/${pledge.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);
  });
});

describe('POST /api/pledges/:id/payments', () => {
  it('records a payment against a pledge', async () => {
    const contact = await seedContact(orgId);
    const pledge = await seedPledge(orgId, contact.id, { totalAmount: 1000, paidAmount: 0 });
    const installment = await seedPledgeInstallment(pledge.id, orgId, { amount: 250 });

    const res = await app.inject({
      method: 'POST',
      url: `/api/pledges/${pledge.id}/payments`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: {
        installmentId: installment.id,
        amount: 250,
        date: new Date().toISOString().split('T')[0],
      },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT paid_amount FROM pledges WHERE id = $1', [pledge.id]);
    expect(Number(dbResult.rows[0].paid_amount)).toBe(250);
  });
});

describe('GET /api/pledges/stats', () => {
  it('returns aggregate stats', async () => {
    const contact = await seedContact(orgId);
    await seedPledge(orgId, contact.id, { totalAmount: 1000, status: 'active' });
    await seedPledge(orgId, contact.id, { totalAmount: 2000, status: 'active' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges/stats',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toBeDefined();
  });
});

describe('GET /api/pledges/reports', () => {
  it('returns reports data', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges/reports',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toBeDefined();
  });
});

describe('POST /api/pledges/:id/portal-link', () => {
  it.skip('generates a portal link (may require Stripe)', async () => {
    const contact = await seedContact(orgId);
    const pledge = await seedPledge(orgId, contact.id);

    const res = await app.inject({
      method: 'POST',
      url: `/api/pledges/${pledge.id}/portal-link`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('Tenant isolation', () => {
  it('cannot see pledges from another org', async () => {
    const contact = await seedContact(orgId);
    await seedPledge(orgId, contact.id);

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const contact2 = await seedContact(org2.id, { firstName: 'Other' });
    await seedPledge(org2.id, contact2.id);

    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/pledges',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});
