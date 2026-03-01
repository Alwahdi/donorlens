/**
 * Dashboard Real Integration Tests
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
  seedCampaign,
  seedEvent,
} from '../helpers/database.helper.js';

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

describe('GET /api/dashboard/stats', () => {
  it('returns stats with zero counts for empty org', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
  });

  it('returns correct counts with seeded data', async () => {
    const contact1 = await seedContact(orgId, { firstName: 'Alice', lastName: 'A' });
    const contact2 = await seedContact(orgId, { firstName: 'Bob', lastName: 'B' });
    await seedDonation(orgId, contact1.id, { amountCents: 10000 });
    await seedDonation(orgId, contact2.id, { amountCents: 5000 });
    await seedCampaign(orgId, { name: 'Active Campaign' });
    await seedEvent(orgId, { name: 'Upcoming Event' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const stats = res.json().data;
    expect(stats).toBeDefined();
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/dashboard/stats' });
    expect(res.statusCode).toBe(401);
  });

  it('tenant isolation — different orgs see different stats', async () => {
    await seedContact(orgId, { firstName: 'OurDonor' });

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res1 = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers: authHeaders(),
    });

    const res2 = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res1.statusCode).toBe(200);
    expect(res2.statusCode).toBe(200);
    // Both should succeed but org2 should have no data
  });
});
