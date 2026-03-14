/**
 * Matching Gifts Real Integration Tests
 *
 * Tests matching gift request and company CRUD against real PostgreSQL.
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
  seedMatchingGiftCompany,
  seedMatchingGiftRequest,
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

  await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
    orgId,
  ]);
});

const authHeaders = () => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

describe('GET /api/matching-gifts', () => {
  it('returns empty list when no requests exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
  });

  it('returns seeded matching gift requests', async () => {
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'Donor' });
    const donation = await seedDonation(orgId, contact.id, { amountCents: 5000 });
    const company = await seedMatchingGiftCompany({ name: 'Acme Corp' });
    await seedMatchingGiftRequest(orgId, donation.id, company.id, { contactId: contact.id });

    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/matching-gifts' });
    expect(res.statusCode).toBe(401);
  });
});

describe('GET /api/matching-gifts/stats', () => {
  it('returns aggregate stats', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts/stats',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toBeDefined();
  });
});

describe('GET /api/matching-gifts/:id', () => {
  it('returns a specific request', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id);
    const company = await seedMatchingGiftCompany();
    const request = await seedMatchingGiftRequest(orgId, donation.id, company.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/matching-gifts/${request.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(request.id);
  });

  it('404 for nonexistent request', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/matching-gifts', () => {
  it('creates a matching gift request', async () => {
    const contact = await seedContact(orgId, { firstName: 'Bob', lastName: 'Matcher' });
    const donation = await seedDonation(orgId, contact.id, { amountCents: 10000 });
    const company = await seedMatchingGiftCompany({ name: 'BigCo' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/matching-gifts',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: {
        donationId: donation.id,
        companyId: company.id,
        estimatedAmount: 10000,
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.id).toBeDefined();

    const dbResult = await pool.query('SELECT * FROM matching_gift_requests WHERE id = $1', [
      body.data.id,
    ]);
    expect(dbResult.rows).toHaveLength(1);
    expect(dbResult.rows[0].organization_id).toBe(orgId);
  });
});

describe('PATCH /api/matching-gifts/:id/status', () => {
  it('updates request status to submitted', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id);
    const company = await seedMatchingGiftCompany();
    const request = await seedMatchingGiftRequest(orgId, donation.id, company.id, {
      status: 'pending',
    });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/matching-gifts/${request.id}/status`,
      headers: authHeaders(),
      payload: { status: 'submitted' },
    });

    expect(res.statusCode).toBe(200);

    const dbResult = await pool.query('SELECT status FROM matching_gift_requests WHERE id = $1', [
      request.id,
    ]);
    expect(dbResult.rows[0].status).toBe('submitted');
  });

  it('transitions status from submitted to approved', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id);
    const company = await seedMatchingGiftCompany();
    const request = await seedMatchingGiftRequest(orgId, donation.id, company.id, {
      status: 'submitted',
    });

    const res = await app.inject({
      method: 'PATCH',
      url: `/api/matching-gifts/${request.id}/status`,
      headers: authHeaders(),
      payload: { status: 'approved' },
    });

    expect(res.statusCode).toBe(200);
    const dbResult = await pool.query('SELECT status FROM matching_gift_requests WHERE id = $1', [
      request.id,
    ]);
    expect(dbResult.rows[0].status).toBe('approved');
  });
});

describe('POST /api/matching-gifts/:id/record-received', () => {
  it('records match received amount', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id, { amountCents: 5000 });
    const company = await seedMatchingGiftCompany();
    const request = await seedMatchingGiftRequest(orgId, donation.id, company.id, {
      status: 'approved',
    });

    const res = await app.inject({
      method: 'POST',
      url: `/api/matching-gifts/${request.id}/record-received`,
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      payload: { receivedAmount: 5000 },
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('GET /api/matching-gifts/companies', () => {
  it('returns list of companies', async () => {
    await seedMatchingGiftCompany({ name: 'Company A' });
    await seedMatchingGiftCompany({ name: 'Company B' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts/companies',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.length).toBeGreaterThanOrEqual(2);
  });
});

describe('POST /api/matching-gifts/companies', () => {
  it('creates a new company', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/matching-gifts/companies',
      headers: authHeaders(),
      payload: {
        name: 'New Corp',
        domain: 'newcorp.com',
        matchRatio: 2.0,
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data.id).toBeDefined();
  });
});

describe('Tenant isolation', () => {
  it('cannot see matching gift requests from another org', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id);
    const company = await seedMatchingGiftCompany();
    await seedMatchingGiftRequest(orgId, donation.id, company.id);

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      org2.id,
    ]);
    const contact2 = await seedContact(org2.id, { firstName: 'Other' });
    const donation2 = await seedDonation(org2.id, contact2.id);
    await seedMatchingGiftRequest(org2.id, donation2.id, company.id);

    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/matching-gifts',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
  });
});
