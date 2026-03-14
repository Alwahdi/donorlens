/**
 * Forms Real Integration Tests
 *
 * Tests form CRUD, cloning, analytics, submissions, and embed against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedForm,
  seedFormSubmission,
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

describe('GET /api/forms', () => {
  it('returns empty list when no forms exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/forms',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded forms', async () => {
    await seedForm(orgId, { name: 'Donation Form' });
    await seedForm(orgId, { name: 'Event Registration' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/forms',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedForm(orgId, { name: `Form ${i}` });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/forms?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/forms' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/forms', () => {
  it('creates a form and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/forms',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: {
        name: 'New Donation Form',
        slug: 'new-donation-form',
        type: 'donation',
        status: 'draft',
        fields: [{ name: 'amount', type: 'number', required: true }],
        settings: { thankYouMessage: 'Thank you!' },
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const dbResult = await pool.query('SELECT * FROM forms WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].name).toBe('New Donation Form');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });

  it('422 when name is missing', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/forms',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: { slug: 'no-name-form', type: 'donation' },
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/forms/:id', () => {
  it('returns a specific form', async () => {
    const form = await seedForm(orgId, { name: 'My Form' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/forms/${form.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(form.id);
  });

  it('404 for nonexistent form', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/forms/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/forms/:id', () => {
  it('updates a form', async () => {
    const form = await seedForm(orgId, { name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/forms/${form.id}`,
      headers: authHeaders(),
      payload: { name: 'Updated Name' },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name FROM forms WHERE id = $1', [form.id]);
    expect(dbResult.rows[0].name).toBe('Updated Name');
  });
});

describe('DELETE /api/forms/:id', () => {
  it('deletes a form', async () => {
    const form = await seedForm(orgId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/forms/${form.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);
  });
});

describe('POST /api/forms/:id/clone', () => {
  it('clones a form creating a new entry', async () => {
    const form = await seedForm(orgId, { name: 'Original Form' });

    const res = await app.inject({
      method: 'POST',
      url: `/api/forms/${form.id}/clone`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();
    expect(body.data.id).not.toBe(form.id);
  });
});

describe('GET /api/forms/:id/analytics', () => {
  it('returns analytics counts', async () => {
    const form = await seedForm(orgId);
    await seedFormSubmission(form.id, orgId);
    await seedFormSubmission(form.id, orgId);

    const res = await app.inject({
      method: 'GET',
      url: `/api/forms/${form.id}/analytics`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });
});

describe('GET /api/forms/:id/submissions', () => {
  it('returns paginated submissions', async () => {
    const form = await seedForm(orgId);
    await seedFormSubmission(form.id, orgId, { data: { name: 'Alice' } });
    await seedFormSubmission(form.id, orgId, { data: { name: 'Bob' } });

    const res = await app.inject({
      method: 'GET',
      url: `/api/forms/${form.id}/submissions?page=1&limit=10`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });
});

describe('GET /api/forms/:id/embed', () => {
  it('returns embed code', async () => {
    const form = await seedForm(orgId);

    const res = await app.inject({
      method: 'GET',
      url: `/api/forms/${form.id}/embed`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toBeDefined();
  });
});

describe('Tenant isolation', () => {
  it('cannot see forms from another org', async () => {
    await seedForm(orgId, { name: 'Our Form' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedForm(org2.id, { name: 'Their Form' });

    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/forms',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});
