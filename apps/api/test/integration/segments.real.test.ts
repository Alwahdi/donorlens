/**
 * Segments Real Integration Tests
 *
 * Tests segment CRUD, member management, preview, refresh, pagination,
 * and tenant isolation against real PostgreSQL.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedSegment,
  seedSegmentMember,
  seedContact,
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

describe('GET /api/segments', () => {
  it('returns empty list when no segments exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/segments',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.total).toBe(0);
  });

  it('returns seeded segments', async () => {
    await seedSegment(orgId, userId, { name: 'Major Donors' });
    await seedSegment(orgId, userId, { name: 'Lapsed Donors' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(2);
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedSegment(orgId, userId, { name: `Segment ${i}` });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
    expect(body.meta.totalPages).toBe(3);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/segments' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/segments', () => {
  it('creates a segment and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'High-Value Donors',
        description: 'Donors who gave over $1000',
        rules: { combinator: 'and', rules: [] },
        isDynamic: true,
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();
    expect(body.data.name).toBe('High-Value Donors');

    const dbResult = await pool.query('SELECT * FROM segments WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].name).toBe('High-Value Donors');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
    expect(dbResult.rows[0].created_by).toBe(userId);
  });

  it('creates a static segment', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Manual List',
        isDynamic: false,
      }),
    });

    expect(res.statusCode).toBe(201);

    const dbResult = await pool.query('SELECT is_dynamic FROM segments WHERE id = $1', [
      res.json().data.id,
    ]);
    expect(dbResult.rows[0].is_dynamic).toBe(false);
  });

  it('422 for missing name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ description: 'no name' }),
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid rules structure', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Bad Segment',
        rules: { combinator: 'xor', rules: [] },
      }),
    });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/segments/:id', () => {
  it('returns a specific segment', async () => {
    const segment = await seedSegment(orgId, userId, { name: 'VIP' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${segment.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(segment.id);
    expect(res.json().data.name).toBe('VIP');
  });

  it('404 for nonexistent segment', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/segments/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/segments/:id', () => {
  it('updates a segment', async () => {
    const segment = await seedSegment(orgId, userId, { name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/segments/${segment.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ name: 'Updated Segment' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name FROM segments WHERE id = $1', [segment.id]);
    expect(dbResult.rows[0].name).toBe('Updated Segment');
  });

  it('updates segment rules', async () => {
    const segment = await seedSegment(orgId, userId);

    const newRules = {
      combinator: 'and',
      rules: [{ field: 'totalGiven', operator: '>', value: 1000 }],
    };

    const res = await app.inject({
      method: 'PUT',
      url: `/api/segments/${segment.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ rules: newRules }),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('DELETE /api/segments/:id', () => {
  it('soft-deletes a segment', async () => {
    const segment = await seedSegment(orgId, userId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/segments/${segment.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT deleted_at FROM segments WHERE id = $1', [
      segment.id,
    ]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });
});

describe('GET /api/segments/:id/contacts', () => {
  it('returns contacts belonging to a segment', async () => {
    const segment = await seedSegment(orgId, userId);
    const contact1 = await seedContact(orgId, { firstName: 'Alice', lastName: 'A' });
    const contact2 = await seedContact(orgId, { firstName: 'Bob', lastName: 'B' });

    await seedSegmentMember(segment.id, contact1.id);
    await seedSegmentMember(segment.id, contact2.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${segment.id}/contacts`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
  });

  it('returns empty list when segment has no members', async () => {
    const segment = await seedSegment(orgId, userId);

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${segment.id}/contacts`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('404 for nonexistent segment', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/segments/00000000-0000-0000-0000-000000000000/contacts',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/segments/preview', () => {
  it('previews segment with empty rules', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments/preview',
      headers: authHeaders(),
      body: JSON.stringify({
        rules: { combinator: 'and', rules: [] },
      }),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toBeDefined();
  });
});

describe('POST /api/segments/:id/refresh', () => {
  it('refreshes segment membership', async () => {
    const segment = await seedSegment(orgId, userId);

    const res = await app.inject({
      method: 'POST',
      url: `/api/segments/${segment.id}/refresh`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT last_computed_at FROM segments WHERE id = $1', [
      segment.id,
    ]);
    expect(dbResult.rows[0].last_computed_at).not.toBeNull();
  });

  it('404 for nonexistent segment', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/segments/00000000-0000-0000-0000-000000000000/refresh',
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('Tenant isolation', () => {
  it('cannot see segments from another org', async () => {
    await seedSegment(orgId, userId, { name: 'Our Segment' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/segments',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });

  it('cannot access another org segment by ID', async () => {
    const segment = await seedSegment(orgId, userId, { name: 'Private Segment' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/segments/${segment.id}`,
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(404);
  });
});
