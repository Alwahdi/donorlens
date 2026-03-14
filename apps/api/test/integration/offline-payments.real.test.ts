/**
 * Offline Payments Real Integration Tests
 *
 * Tests against real PostgreSQL — no mocks.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedCampaign,
  seedPaymentMethod,
  seedOfflineReport,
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

// =============================================================================
// Payment Method Config
// =============================================================================

describe('Payment method config CRUD', () => {
  it('returns empty when no methods configured', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toEqual([]);
  });

  it('upserts and retrieves payment methods sorted by sortOrder', async () => {
    const putRes = await app.inject({
      method: 'PUT',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
      payload: {
        configs: [
          { method: 'zelle', enabled: true, accountIdentifier: 'pay@org.com', sortOrder: 2 },
          { method: 'check', enabled: true, checkPayableTo: 'Org Inc', sortOrder: 1 },
        ],
      },
    });

    expect(putRes.statusCode).toBe(200);
    expect(putRes.json().data).toHaveLength(2);

    const getRes = await app.inject({
      method: 'GET',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
    });

    const methods = getRes.json().data;
    expect(methods).toHaveLength(2);
    expect(methods[0].method).toBe('check');
    expect(methods[1].method).toBe('zelle');
  });

  it('updates existing method on re-upsert', async () => {
    await app.inject({
      method: 'PUT',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
      payload: { configs: [{ method: 'zelle', enabled: true }] },
    });

    await app.inject({
      method: 'PUT',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
      payload: { configs: [{ method: 'zelle', enabled: false }] },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations/payment-methods',
      headers: authHeaders(),
    });

    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].enabled).toBe(false);
  });
});

// =============================================================================
// Manual Donation
// =============================================================================

describe('Manual donation recording', () => {
  it('records donation and creates contact + payment record', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      headers: authHeaders(),
      payload: {
        donorName: 'Alice Johnson',
        donorEmail: 'alice@example.com',
        amount: 250.5,
        date: '2026-01-15',
        paymentMethod: 'check',
        checkNumber: '1234',
        notes: 'Annual gala gift',
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.headers.location).toMatch(/^\/api\/donations\//);

    // Verify contact was created
    const contacts = await pool.query(
      `SELECT * FROM contacts WHERE organization_id = $1 AND first_name = 'Alice'`,
      [orgId]
    );
    expect(contacts.rows).toHaveLength(1);
    expect(contacts.rows[0].last_name).toBe('Johnson');

    // Verify donation record
    const donations = await pool.query(
      `SELECT * FROM donations WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [orgId]
    );
    expect(donations.rows).toHaveLength(1);
    expect(Number(donations.rows[0].amount)).toBeCloseTo(250.5);

    // Verify payment record
    const payments = await pool.query(
      `SELECT * FROM payment_records WHERE organization_id = $1 AND reference_id = $2`,
      [orgId, donations.rows[0].id]
    );
    expect(payments.rows).toHaveLength(1);
    expect(payments.rows[0].amount_cents).toBe(25050);
  });
});

// =============================================================================
// Self-Report Flow
// =============================================================================

describe('Self-report + confirm flow', () => {
  it('submit → list → confirm → donation created', async () => {
    const campaign = await seedCampaign(orgId, { slug: 'gala-2026' });

    // Enable a payment method for the org
    await seedPaymentMethod(orgId, { method: 'zelle', enabled: true });

    // Public: get payment methods
    const methodsRes = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${campaign.slug}/payment-methods`,
    });
    expect(methodsRes.statusCode).toBe(200);
    expect(methodsRes.json().data).toHaveLength(1);

    // Public: submit self-report
    const reportRes = await app.inject({
      method: 'POST',
      url: `/public/campaigns/${campaign.slug}/offline-report`,
      payload: {
        donorName: 'Bob Smith',
        donorEmail: 'bob@example.com',
        paymentMethod: 'zelle',
        amountCents: 10000,
        transactionRef: 'ZEL-123',
      },
    });
    expect(reportRes.statusCode).toBe(201);
    const reportId = reportRes.json().data.id;

    // Staff: list pending
    const listRes = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review',
      headers: authHeaders(),
    });
    expect(listRes.statusCode).toBe(200);
    expect(listRes.json().data).toHaveLength(1);
    expect(listRes.json().data[0].id).toBe(reportId);

    // Staff: confirm
    const confirmRes = await app.inject({
      method: 'PATCH',
      url: `/api/donations/pending-review/${reportId}/review`,
      headers: authHeaders(),
      payload: { action: 'confirm', notes: 'Verified in Zelle' },
    });
    expect(confirmRes.statusCode).toBe(200);
    expect(confirmRes.json().data.reviewStatus).toBe('confirmed');

    // Verify donation was created
    const donations = await pool.query(
      `SELECT * FROM donations WHERE organization_id = $1 ORDER BY created_at DESC LIMIT 1`,
      [orgId]
    );
    expect(donations.rows).toHaveLength(1);
    expect(Number(donations.rows[0].amount)).toBeCloseTo(100);
  });
});

describe('Self-report + reject flow', () => {
  it('submit → reject → no donation created', async () => {
    const campaign = await seedCampaign(orgId, { slug: 'spring-drive' });

    const reportRes = await app.inject({
      method: 'POST',
      url: `/public/campaigns/${campaign.slug}/offline-report`,
      payload: {
        donorName: 'Eve Doe',
        paymentMethod: 'cash',
        amountCents: 5000,
      },
    });
    expect(reportRes.statusCode).toBe(201);
    const reportId = reportRes.json().data.id;

    const rejectRes = await app.inject({
      method: 'PATCH',
      url: `/api/donations/pending-review/${reportId}/review`,
      headers: authHeaders(),
      payload: { action: 'reject', notes: 'Could not verify' },
    });
    expect(rejectRes.statusCode).toBe(200);
    expect(rejectRes.json().data.reviewStatus).toBe('rejected');
    expect(rejectRes.json().data.reviewNotes).toBe('Could not verify');

    // No donation should exist
    const donations = await pool.query(`SELECT * FROM donations WHERE organization_id = $1`, [
      orgId,
    ]);
    expect(donations.rows).toHaveLength(0);
  });
});

describe('Double-review prevention', () => {
  it('400 when reviewing already-confirmed report', async () => {
    const campaign = await seedCampaign(orgId, { slug: 'double-test' });

    const reportRes = await app.inject({
      method: 'POST',
      url: `/public/campaigns/${campaign.slug}/offline-report`,
      payload: {
        donorName: 'Repeat Donor',
        paymentMethod: 'venmo',
        amountCents: 3000,
      },
    });
    const reportId = reportRes.json().data.id;

    // First review — confirm
    await app.inject({
      method: 'PATCH',
      url: `/api/donations/pending-review/${reportId}/review`,
      headers: authHeaders(),
      payload: { action: 'confirm' },
    });

    // Second review — should fail
    const secondRes = await app.inject({
      method: 'PATCH',
      url: `/api/donations/pending-review/${reportId}/review`,
      headers: authHeaders(),
      payload: { action: 'confirm' },
    });
    expect(secondRes.statusCode).toBe(400);
  });
});

describe('Public methods returns only enabled', () => {
  it('filters disabled methods', async () => {
    const campaign = await seedCampaign(orgId, { slug: 'public-test' });
    await seedPaymentMethod(orgId, { method: 'check', enabled: true });
    await seedPaymentMethod(orgId, { method: 'zelle', enabled: false });

    const res = await app.inject({
      method: 'GET',
      url: `/public/campaigns/${campaign.slug}/payment-methods`,
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(res.json().data[0].method).toBe('check');
  });
});

describe('Cross-org isolation', () => {
  it('org B cannot see org A reports', async () => {
    const { org: orgB, owner: ownerB } = await seedFullOrg({ orgName: 'Org B' });
    const tokenB = createTestToken({
      sub: ownerB.id,
      organizationId: orgB.id,
      role: 'owner',
    });

    // Seed report in org A
    await seedOfflineReport(orgId);

    // Org B should see no reports
    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review',
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'Content-Type': 'application/json',
      },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});

describe('Pending count accuracy', () => {
  it('returns correct count of pending reports', async () => {
    await seedOfflineReport(orgId, { reviewStatus: 'pending' });
    await seedOfflineReport(orgId, { reviewStatus: 'pending', donorName: 'Second' });
    await seedOfflineReport(orgId, { reviewStatus: 'confirmed', donorName: 'Third' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review/count',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.count).toBe(2);
  });
});
