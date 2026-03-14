/**
 * Bulk Operations Real Integration Tests
 *
 * Tests bulk contact/donation update, delete, and tag endpoints against real PostgreSQL.
 * Routes require auth and appropriate permissions.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedContact,
  seedDonation,
  seedBulkOperation,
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

describe('POST /api/bulk/contacts/update', () => {
  it('bulk updates contact fields', async () => {
    const c1 = await seedContact(orgId, { firstName: 'A', lastName: 'One' });
    const c2 = await seedContact(orgId, { firstName: 'B', lastName: 'Two' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/contacts/update',
      headers: authHeaders(),
      payload: {
        ids: [c1.id, c2.id],
        changes: { donorStatus: 'active' },
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data).toBeDefined();

    // Verify changes in DB
    const dbResult = await pool.query(`SELECT donor_status FROM contacts WHERE id = ANY($1)`, [
      [c1.id, c2.id],
    ]);
    for (const row of dbResult.rows) {
      expect(row.donor_status).toBe('active');
    }
  });

  it('401 without auth', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/contacts/update',
      headers: { 'Content-Type': 'application/json' },
      payload: { ids: [], changes: {} },
    });

    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/bulk/contacts/delete', () => {
  it('bulk deletes contacts', async () => {
    const c1 = await seedContact(orgId);
    const c2 = await seedContact(orgId);

    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/contacts/delete',
      headers: authHeaders(),
      payload: { ids: [c1.id, c2.id] },
    });

    expect(res.statusCode).toBe(201);

    // Verify contacts are deleted or soft-deleted
    const dbResult = await pool.query(`SELECT deleted_at FROM contacts WHERE id = ANY($1)`, [
      [c1.id, c2.id],
    ]);
    for (const row of dbResult.rows) {
      expect(row.deleted_at).not.toBeNull();
    }
  });
});

describe('POST /api/bulk/contacts/tag', () => {
  it('adds tags to contacts', async () => {
    const c1 = await seedContact(orgId);
    const c2 = await seedContact(orgId);

    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/contacts/tag',
      headers: authHeaders(),
      payload: {
        ids: [c1.id, c2.id],
        tags: ['vip', 'major-donor'],
        action: 'add',
      },
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('POST /api/bulk/donations/update', () => {
  it('bulk updates donation fields', async () => {
    const contact = await seedContact(orgId);
    const d1 = await seedDonation(orgId, contact.id, { amountCents: 5000 });
    const d2 = await seedDonation(orgId, contact.id, { amountCents: 10000 });

    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/donations/update',
      headers: authHeaders(),
      payload: {
        ids: [d1.id, d2.id],
        changes: { notes: 'Bulk updated' },
      },
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('POST /api/bulk/donations/delete', () => {
  it('bulk deletes donations', async () => {
    const contact = await seedContact(orgId);
    const d1 = await seedDonation(orgId, contact.id);
    const d2 = await seedDonation(orgId, contact.id);

    const res = await app.inject({
      method: 'POST',
      url: '/api/bulk/donations/delete',
      headers: authHeaders(),
      payload: { ids: [d1.id, d2.id] },
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('GET /api/bulk/operations', () => {
  it('lists past bulk operations', async () => {
    await seedBulkOperation(orgId, userId, { operation: 'update', resourceType: 'contact' });
    await seedBulkOperation(orgId, userId, { operation: 'delete', resourceType: 'donation' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/bulk/operations',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(2);
  });
});

describe('GET /api/bulk/operations/:id', () => {
  it('returns a specific operation', async () => {
    const op = await seedBulkOperation(orgId, userId, {
      operation: 'tag',
      resourceType: 'contact',
      totalCount: 5,
      processedCount: 5,
    });

    const res = await app.inject({
      method: 'GET',
      url: `/api/bulk/operations/${op.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.id).toBe(op.id);
  });

  it('404 for nonexistent operation', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/bulk/operations/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('Tenant isolation', () => {
  it('cannot see bulk operations from another org', async () => {
    await seedBulkOperation(orgId, userId);

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/bulk/operations',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});
