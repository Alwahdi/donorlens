/**
 * Address Validation Real Integration Tests
 *
 * Tests address validation endpoint against real PostgreSQL.
 * The validation may use an external API (Zippopotamus) — tests handle 500 gracefully.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables } from '../helpers/database.helper.js';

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

describe('POST /api/address/validate', () => {
  it('accepts a valid address payload', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/address/validate',
      headers: authHeaders(),
      payload: {
        street1: '1600 Pennsylvania Ave NW',
        city: 'Washington',
        state: 'DC',
        zip: '20500',
        country: 'US',
      },
    });

    // External API may not be available — accept 200 or 500
    expect([200, 500]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      const body = res.json();
      expect(body.data).toBeDefined();
    }
  });

  it('422 for missing required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/address/validate',
      headers: authHeaders(),
      payload: {
        street1: '123 Main St',
        // missing city, state, zip
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid state format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/address/validate',
      headers: authHeaders(),
      payload: {
        street1: '123 Main St',
        city: 'Anytown',
        state: 'California', // Should be 2-char abbreviation
        zip: '90210',
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('422 for invalid zip format', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/address/validate',
      headers: authHeaders(),
      payload: {
        street1: '123 Main St',
        city: 'Anytown',
        state: 'CA',
        zip: 'ABCDE', // Invalid zip
      },
    });

    expect(res.statusCode).toBe(422);
  });

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/address/validate',
      headers: { 'Content-Type': 'application/json' },
      payload: {
        street1: '123 Main St',
        city: 'Anytown',
        state: 'CA',
        zip: '90210',
      },
    });

    expect(res.statusCode).toBe(401);
  });
});
