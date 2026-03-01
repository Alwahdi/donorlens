/**
 * Contacts Real Integration Tests
 *
 * Tests contact CRUD against a real PostgreSQL database.
 * No mocks — real services, real tenant context, real DB queries.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedContact } from '../helpers/database.helper.js';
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

describe('GET /api/contacts', () => {
  it('returns empty list when no contacts exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  it('returns seeded contacts', async () => {
    await seedContact(orgId, { firstName: 'Alice', lastName: 'Smith' });
    await seedContact(orgId, { firstName: 'Bob', lastName: 'Jones' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('filters by donor status', async () => {
    await seedContact(orgId, { firstName: 'Active', lastName: 'Donor' });
    // Default donor_status is 'prospect'

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?donorStatus=prospect',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(1);
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedContact(orgId, { firstName: `User${i}`, lastName: 'Test' });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
    });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/contacts', () => {
  it('creates a contact and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        firstName: 'New',
        lastName: 'Contact',
        email: 'new@example.com',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBeDefined();

    // Verify in DB
    const dbResult = await pool.query('SELECT * FROM contacts WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].first_name).toBe('New');
    expect(dbResult.rows[0].last_name).toBe('Contact');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });

  it('creates contact with minimal data', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ firstName: 'Minimal' }),
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('GET /api/contacts/:id', () => {
  it('returns a specific contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'Jane', lastName: 'Doe' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${contact.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.id).toBe(contact.id);
  });

  it('404 for nonexistent contact', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/contacts/:id', () => {
  it('updates a contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'Old', lastName: 'Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${contact.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ firstName: 'Updated', lastName: 'Name' }),
    });

    expect(res.statusCode).toBe(200);

    // Verify in DB
    const dbResult = await pool.query('SELECT first_name FROM contacts WHERE id = $1', [
      contact.id,
    ]);
    expect(dbResult.rows[0].first_name).toBe('Updated');
  });
});

describe('DELETE /api/contacts/:id', () => {
  it('soft-deletes a contact', async () => {
    const contact = await seedContact(orgId, { firstName: 'ToDelete', lastName: 'Me' });

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${contact.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    // Verify soft-deleted in DB
    const dbResult = await pool.query('SELECT deleted_at FROM contacts WHERE id = $1', [
      contact.id,
    ]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });

  it('deleted contact not returned in list', async () => {
    const contact = await seedContact(orgId);

    await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${contact.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeaders(),
    });

    expect(res.json().data).toHaveLength(0);
  });
});

describe('Tenant isolation', () => {
  it('cannot see contacts from another org', async () => {
    // Seed contact in our org
    await seedContact(orgId, { firstName: 'OurContact' });

    // Create a second org + user
    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedContact(org2.id, { firstName: 'TheirContact' });

    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    // Query with org2 token — should only see org2's contact
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].firstName).toBe('TheirContact');
  });
});
