/**
 * Campaigns Real Integration Tests
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables, seedCampaign } from '../helpers/database.helper.js';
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

describe('GET /api/campaigns', () => {
  it('returns empty list when no campaigns exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('returns seeded campaigns', async () => {
    await seedCampaign(orgId, { name: 'Spring Gala' });
    await seedCampaign(orgId, { name: 'Year End Appeal' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });

  it('paginates results', async () => {
    for (let i = 0; i < 5; i++) {
      await seedCampaign(orgId, { name: `Campaign ${i}`, slug: `camp-${i}-${Date.now()}` });
    }

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns?page=1&limit=2',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(2);
    expect(body.meta.total).toBe(5);
  });
});

describe('POST /api/campaigns', () => {
  it('creates a campaign and persists to DB', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        name: 'Annual Fund',
        status: 'draft',
        description: 'Our annual fundraising campaign',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const dbResult = await pool.query('SELECT * FROM campaigns WHERE id = $1', [body.data.id]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].name).toBe('Annual Fund');
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });

  it('auto-generates slug from name', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({ name: 'Spring Gala 2026' }),
    });

    expect(res.statusCode).toBe(201);
    const dbResult = await pool.query('SELECT slug FROM campaigns WHERE id = $1', [
      res.json().data.id,
    ]);
    expect(dbResult.rows[0].slug).toBe('spring-gala-2026');
  });
});

describe('GET /api/campaigns/:id', () => {
  it('returns a specific campaign', async () => {
    const campaign = await seedCampaign(orgId, { name: 'My Campaign' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${campaign.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(campaign.id);
  });

  it('404 for nonexistent campaign', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('PUT /api/campaigns/:id', () => {
  it('updates a campaign', async () => {
    const campaign = await seedCampaign(orgId, { name: 'Old Name' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/campaigns/${campaign.id}`,
      headers: authHeaders(),
      body: JSON.stringify({ name: 'Updated Name' }),
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT name FROM campaigns WHERE id = $1', [campaign.id]);
    expect(dbResult.rows[0].name).toBe('Updated Name');
  });
});

describe('DELETE /api/campaigns/:id', () => {
  it('soft-deletes a campaign', async () => {
    const campaign = await seedCampaign(orgId);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${campaign.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT deleted_at FROM campaigns WHERE id = $1', [
      campaign.id,
    ]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });
});

describe('Tenant isolation', () => {
  it('cannot see campaigns from another org', async () => {
    await seedCampaign(orgId, { name: 'Our Campaign' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await seedCampaign(org2.id, { name: 'Their Campaign' });

    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});
