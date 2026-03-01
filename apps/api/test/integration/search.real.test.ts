/**
 * Search Real Integration Tests
 *
 * Tests search endpoints against real DB with seeded data.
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

describe('Contact search', () => {
  it('searches contacts by name', async () => {
    await seedContact(orgId, { firstName: 'Alice', lastName: 'Wonderland' });
    await seedContact(orgId, { firstName: 'Bob', lastName: 'Builder' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?search=Alice',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(1);
    expect(body.data.some((c: any) => c.firstName === 'Alice')).toBe(true);
  });

  it('search returns empty for no matches', async () => {
    await seedContact(orgId, { firstName: 'Alice', lastName: 'A' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?search=ZZZnoexist',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});

describe('Campaign search', () => {
  it('searches campaigns by name', async () => {
    await seedCampaign(orgId, { name: 'Spring Gala 2026' });
    await seedCampaign(orgId, { name: 'Year End Appeal' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/campaigns?search=Spring',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBeGreaterThanOrEqual(1);
  });
});
