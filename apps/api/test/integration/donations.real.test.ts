/**
 * Donations Real Integration Tests
 *
 * Tests donation CRUD against real PostgreSQL.
 * Donation creation requires a verified org (requireVerifiedOrg middleware).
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

async function setupVerifiedOrg() {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg();
  orgId = org.id;
  userId = owner.id;
  token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });

  // Mark org as verified so requireVerifiedOrg passes
  await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
    orgId,
  ]);
}

beforeEach(setupVerifiedOrg);

const authHeaders = () => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

describe('GET /api/donations', () => {
  it('returns empty list when no donations exist', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data).toEqual([]);
  });

  it('returns seeded donations', async () => {
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'Donor' });
    await seedDonation(orgId, contact.id, { amountCents: 5000 });
    await seedDonation(orgId, contact.id, { amountCents: 10000 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data.length).toBe(2);
  });

  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/donations' });
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/donations', () => {
  it('creates a donation and auto-creates contact', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        donorName: 'Jane Doe',
        amount: 100,
        date: new Date().toISOString(),
        paymentMethod: 'card',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.success).toBe(true);
    expect(body.data.id).toBeDefined();

    // Verify donation in DB
    const donationResult = await pool.query('SELECT * FROM donations WHERE id = $1', [
      body.data.id,
    ]);
    expect(donationResult.rows).toHaveLength(1);
    expect(Number(donationResult.rows[0].amount)).toBe(100);

    // Verify contact was auto-created
    const contactResult = await pool.query(
      'SELECT * FROM contacts WHERE organization_id = $1 AND first_name = $2',
      [orgId, 'Jane']
    );
    expect(contactResult.rows).toHaveLength(1);
    expect(contactResult.rows[0].last_name).toBe('Doe');
  });

  it('links to existing contact by name', async () => {
    await seedContact(orgId, { firstName: 'Jane', lastName: 'Doe' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        donorName: 'Jane Doe',
        amount: 50,
        date: new Date().toISOString(),
        paymentMethod: 'cash',
      }),
    });

    expect(res.statusCode).toBe(201);

    // Should not create a duplicate contact
    const contactResult = await pool.query(
      'SELECT * FROM contacts WHERE organization_id = $1 AND first_name ILIKE $2 AND last_name ILIKE $3',
      [orgId, 'Jane', 'Doe']
    );
    expect(contactResult.rows).toHaveLength(1);
  });

  it('updates contact totals after donation', async () => {
    const contact = await seedContact(orgId, { firstName: 'Bob', lastName: 'Smith' });

    // Update contact to have zero totals
    await pool.query('UPDATE contacts SET total_given = 0, total_gifts = 0 WHERE id = $1', [
      contact.id,
    ]);

    await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        donorName: 'Bob Smith',
        amount: 250,
        date: new Date().toISOString(),
        paymentMethod: 'check',
      }),
    });

    const result = await pool.query('SELECT total_given, total_gifts FROM contacts WHERE id = $1', [
      contact.id,
    ]);
    expect(Number(result.rows[0].total_given)).toBe(250);
    expect(Number(result.rows[0].total_gifts)).toBe(1);
  });

  it('403 when org is not verified', async () => {
    // Revert org to unverified
    await pool.query(`UPDATE organizations SET verification_status = 'unverified' WHERE id = $1`, [
      orgId,
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(), 'Idempotency-Key': `idem-${Date.now()}` },
      body: JSON.stringify({
        donorName: 'Test',
        amount: 10,
        date: new Date().toISOString(),
        paymentMethod: 'card',
      }),
    });

    expect(res.statusCode).toBe(403);
  });
});

describe('GET /api/donations/:id', () => {
  it('returns a specific donation', async () => {
    const contact = await seedContact(orgId, { firstName: 'Alice', lastName: 'D' });
    const donation = await seedDonation(orgId, contact.id);

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${donation.id}`,
      headers: authHeaders(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(donation.id);
  });

  it('404 for nonexistent donation', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/00000000-0000-0000-0000-000000000000',
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(404);
  });
});

describe('DELETE /api/donations/:id', () => {
  it('soft-deletes a donation', async () => {
    const contact = await seedContact(orgId);
    const donation = await seedDonation(orgId, contact.id);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${donation.id}`,
      headers: { Authorization: `Bearer ${token}` },
    });

    expect(res.statusCode).toBe(204);

    const dbResult = await pool.query('SELECT deleted_at FROM donations WHERE id = $1', [
      donation.id,
    ]);
    expect(dbResult.rows[0].deleted_at).not.toBeNull();
  });
});

describe('Tenant isolation', () => {
  it('cannot see donations from another org', async () => {
    const contact = await seedContact(orgId);
    await seedDonation(orgId, contact.id);

    const { org: org2, owner: owner2 } = await seedFullOrg({ orgName: 'Other Org' });
    const otherToken = createTestToken({ sub: owner2.id, organizationId: org2.id, role: 'owner' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${otherToken}`, 'Content-Type': 'application/json' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(0);
  });
});
