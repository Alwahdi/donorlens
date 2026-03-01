/**
 * Onboarding Real Integration Tests
 *
 * Tests the step-by-step onboarding wizard + verification submission.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import { seedFullOrg, truncateAllTables } from '../helpers/database.helper.js';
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

describe('GET /api/onboarding/status', () => {
  it('returns onboarding status with bootstrapped data', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/status',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toBeDefined();
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/onboarding/status' });
    expect(res.statusCode).toBe(401);
  });
});

describe('Step-by-step onboarding wizard', () => {
  it('saves profile (Step 1)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers: authHeaders(),
      body: JSON.stringify({
        name: 'Test Nonprofit',
        website: 'https://example.org',
        phone: '555-0100',
      }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().success).toBe(true);
  });

  it('saves nonprofit details (Step 2)', async () => {
    // Bootstrap first
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers: authHeaders() });

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers: authHeaders(),
      body: JSON.stringify({
        einNumber: '12-3456789',
        nonprofitType: '501c3',
        missionStatement:
          'Our mission is to help communities thrive through education and support programs across the nation.',
        foundedYear: 2010,
        annualBudgetRange: '100k_500k',
      }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('saves address (Step 3)', async () => {
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers: authHeaders() });

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers: authHeaders(),
      body: JSON.stringify({
        addressLine1: '123 Main Street',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'US',
      }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('saves leadership (Step 4)', async () => {
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers: authHeaders() });

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers: authHeaders(),
      body: JSON.stringify({
        title: 'Executive Director',
        firstName: 'Jane',
        lastName: 'Smith',
        email: 'jane@example.org',
      }),
    });

    expect(res.statusCode).toBe(200);
  });

  it('completes full onboarding flow and submits', async () => {
    // Step 0: Bootstrap
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers: authHeaders() });

    // Step 1: Profile
    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers: authHeaders(),
      body: JSON.stringify({ name: 'Test Nonprofit', website: 'https://test.org' }),
    });

    // Step 2: Nonprofit
    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers: authHeaders(),
      body: JSON.stringify({
        einNumber: '12-3456789',
        nonprofitType: '501c3',
        missionStatement:
          'Our mission is to help communities thrive through education and support programs across the nation.',
        foundedYear: 2015,
      }),
    });

    // Step 3: Address
    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers: authHeaders(),
      body: JSON.stringify({
        addressLine1: '456 Oak Ave',
        city: 'Portland',
        state: 'OR',
        postalCode: '97201',
        country: 'US',
      }),
    });

    // Step 4: Leadership
    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers: authHeaders(),
      body: JSON.stringify({
        title: 'CEO',
        firstName: 'John',
        lastName: 'Doe',
        email: 'john@test.org',
      }),
    });

    // Step 5: Submit for verification
    const submitRes = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers: authHeaders(),
      body: JSON.stringify({
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      }),
    });

    expect(submitRes.statusCode).toBe(201);

    // Verify org status changed to pending
    const dbResult = await pool.query(
      'SELECT verification_status FROM organizations WHERE id = $1',
      [orgId]
    );
    expect(dbResult.rows[0].verification_status).toBe('pending');
  });
});

describe('GET /api/onboarding/verification', () => {
  it('returns verification status', async () => {
    // Bootstrap first
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers: authHeaders() });

    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/verification',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
  });
});
