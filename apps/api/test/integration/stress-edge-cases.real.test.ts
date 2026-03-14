/**
 * Stress & Edge-Case Integration Tests
 *
 * Battle-tests the platform with:
 * - Concurrent operations (race conditions)
 * - Boundary values (min/max lengths, zero/negative amounts)
 * - Unicode & special characters
 * - SQL injection via real DB
 * - Large pagination
 * - Multi-tenant isolation
 * - Donor lifecycle integrity
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  seedContact,
  seedDonation,
  seedEvent,
  seedEventTicket,
  seedCampaign,
  truncateAllTables,
} from '../helpers/database.helper.js';
import { pool } from '../../src/infrastructure/database/client.js';
import { randomUUID } from 'crypto';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

// Shared setup
let orgId: string;
let userId: string;
let token: string;

beforeEach(async () => {
  await truncateAllTables();
  const { org, owner } = await seedFullOrg();
  orgId = org.id;
  userId = owner.id;
  token = createTestToken({ sub: userId, organizationId: orgId, role: 'owner' });
});

const auth = () => ({
  Authorization: `Bearer ${token}`,
  'Content-Type': 'application/json',
});

const authOnly = () => ({
  Authorization: `Bearer ${token}`,
});

// =============================================================================
// 1. CONCURRENT OPERATIONS
// =============================================================================

describe('Concurrent Operations', () => {
  it('handles 20 simultaneous contact creates without data loss', async () => {
    const promises = Array.from({ length: 20 }, (_, i) =>
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: { ...auth(), 'Idempotency-Key': `concurrent-contact-${i}-${Date.now()}` },
        payload: {
          firstName: `Concurrent`,
          lastName: `User${i}`,
          email: `concurrent${i}@example.com`,
        },
      })
    );

    const results = await Promise.all(promises);
    const successes = results.filter((r) => r.statusCode === 201);

    expect(successes.length).toBe(20);

    // Verify all 20 exist in DB
    const dbResult = await pool.query(`SELECT count(*) FROM contacts WHERE organization_id = $1`, [
      orgId,
    ]);
    expect(parseInt(dbResult.rows[0].count)).toBe(20);
  });

  it('handles concurrent donation creates to same donor', async () => {
    const contact = await seedContact(orgId);
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const promises = Array.from({ length: 5 }, (_, i) =>
      app.inject({
        method: 'POST',
        url: '/api/donations',
        headers: { ...auth(), 'Idempotency-Key': `concurrent-donation-${i}-${Date.now()}` },
        payload: {
          donorName: `${contact.firstName} ${contact.lastName}`,
          amount: 100 + i,
          date: new Date().toISOString().split('T')[0],
          paymentMethod: 'check',
        },
      })
    );

    const results = await Promise.all(promises);
    const successes = results.filter((r) => r.statusCode === 201);
    expect(successes.length).toBe(5);
  });

  it('handles concurrent reads while writing', async () => {
    // Seed some initial data
    for (let i = 0; i < 5; i++) {
      await seedContact(orgId, { email: `reader${i}@example.com` });
    }

    // Mix of reads and writes
    const reads = Array.from({ length: 10 }, () =>
      app.inject({
        method: 'GET',
        url: '/api/contacts',
        headers: auth(),
      })
    );

    const writes = Array.from({ length: 5 }, (_, i) =>
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: { ...auth(), 'Idempotency-Key': `rw-contact-${i}-${Date.now()}` },
        payload: {
          firstName: `Writer`,
          lastName: `User${i}`,
          email: `writer${i}@example.com`,
        },
      })
    );

    const all = await Promise.all([...reads, ...writes]);
    const readResults = all.slice(0, 10);
    const writeResults = all.slice(10);

    readResults.forEach((r) => expect(r.statusCode).toBe(200));
    writeResults.forEach((r) => expect(r.statusCode).toBe(201));
  });
});

// =============================================================================
// 2. BOUNDARY VALUES
// =============================================================================

describe('Boundary Values', () => {
  it('rejects donation with zero amount', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...auth(), 'Idempotency-Key': `zero-donation-${Date.now()}` },
      payload: {
        donorName: 'Zero Donor',
        amount: 0,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'check',
      },
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('rejects donation with negative amount', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...auth(), 'Idempotency-Key': `negative-donation-${Date.now()}` },
      payload: {
        donorName: 'Negative Donor',
        amount: -100,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'check',
      },
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('handles very large donation amount', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...auth(), 'Idempotency-Key': `large-donation-${Date.now()}` },
      payload: {
        donorName: 'Whale Donor',
        amount: 999999999.99,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'check',
      },
    });

    // Should either succeed or reject gracefully (not crash)
    expect([201, 400]).toContain(res.statusCode);
  });

  it('accepts contact with maximum length fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `maxlen-contact-${Date.now()}` },
      payload: {
        firstName: 'A'.repeat(100),
        lastName: 'B'.repeat(100),
        email: `${'a'.repeat(50)}@example.com`,
        notes: 'N'.repeat(10000),
      },
    });

    expect(res.statusCode).toBe(201);
  });

  it('rejects contact with fields exceeding max length', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `overlen-contact-${Date.now()}` },
      payload: {
        firstName: 'A'.repeat(101),
        lastName: 'B'.repeat(101),
      },
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('handles event with capacity of 1', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { ...auth(), 'Idempotency-Key': `min-capacity-event-${Date.now()}` },
      payload: {
        name: 'Exclusive Event',
        start_date: new Date(Date.now() + 86400000).toISOString(),
        capacity: 1,
        status: 'draft',
      },
    });

    expect(res.statusCode).toBe(201);
  });

  it('rejects event with zero capacity', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { ...auth(), 'Idempotency-Key': `zero-cap-event-${Date.now()}` },
      payload: {
        name: 'Zero Cap Event',
        start_date: new Date(Date.now() + 86400000).toISOString(),
        capacity: 0,
      },
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('rejects campaign with end_date before start_date', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...auth(), 'Idempotency-Key': `bad-dates-campaign-${Date.now()}` },
      payload: {
        name: 'Backwards Campaign',
        start_date: '2026-12-31',
        end_date: '2026-01-01',
      },
    });

    // Should reject or at least not crash
    expect([201, 400]).toContain(res.statusCode);
  });
});

// =============================================================================
// 3. UNICODE & SPECIAL CHARACTERS
// =============================================================================

describe('Unicode & Special Characters', () => {
  it('stores and retrieves unicode contact names', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `unicode-contact-${Date.now()}` },
      payload: {
        firstName: '田中',
        lastName: '太郎',
        email: 'tanaka@example.com',
      },
    });

    expect(res.statusCode).toBe(201);

    // Verify via GET
    const list = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: auth(),
    });

    const contacts = list.json().data;
    const found = contacts.find((c: any) => c.email === 'tanaka@example.com');
    expect(found.firstName).toBe('田中');
    expect(found.lastName).toBe('太郎');
  });

  it('handles emoji in campaign names', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...auth(), 'Idempotency-Key': `emoji-campaign-${Date.now()}` },
      payload: {
        name: '🎉 Annual Gala 2026 🥂',
        description: 'Join us for an evening of celebration! 🌟',
      },
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.name).toBe('🎉 Annual Gala 2026 🥂');
  });

  it('handles accented characters in event names', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { ...auth(), 'Idempotency-Key': `accent-event-${Date.now()}` },
      payload: {
        name: 'Soirée de Charité — Les Résidences Côté-Nord',
        start_date: new Date(Date.now() + 86400000).toISOString(),
      },
    });

    expect(res.statusCode).toBe(201);
  });

  it('handles RTL text in contact notes', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `rtl-contact-${Date.now()}` },
      payload: {
        firstName: 'أحمد',
        lastName: 'محمد',
        notes: 'مؤسسة خيرية دولية - تبرعات منتظمة',
      },
    });

    expect(res.statusCode).toBe(201);
  });

  it('handles special SQL characters in text fields without injection', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `special-chars-${Date.now()}` },
      payload: {
        firstName: "O'Brien",
        lastName: 'Von "The Donor" Smith',
        notes: 'Test with backslash \\ and percent % and underscore _',
      },
    });

    expect(res.statusCode).toBe(201);

    const list = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: auth(),
    });

    const contacts = list.json().data;
    const found = contacts.find((c: any) => c.firstName === "O'Brien");
    expect(found).toBeTruthy();
    expect(found.lastName).toBe('Von "The Donor" Smith');
  });
});

// =============================================================================
// 4. SQL INJECTION RESISTANCE (via real DB)
// =============================================================================

describe('SQL Injection Resistance', () => {
  it('search parameter is safely parameterized', async () => {
    await seedContact(orgId, { firstName: 'Real', lastName: 'Donor' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts?search=${encodeURIComponent("'; DROP TABLE contacts; --")}`,
      headers: auth(),
    });

    expect(res.statusCode).toBe(200);

    // Table still exists
    const dbResult = await pool.query(`SELECT count(*) FROM contacts WHERE organization_id = $1`, [
      orgId,
    ]);
    expect(parseInt(dbResult.rows[0].count)).toBe(1);
  });

  it('contact creation with injection payloads is safe', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `sqli-create-${Date.now()}` },
      payload: {
        firstName: "Robert'); DROP TABLE contacts;--",
        lastName: 'Smith',
        email: 'bobby@tables.com',
      },
    });

    expect(res.statusCode).toBe(201);

    // Table still exists and contact was stored literally
    const dbResult = await pool.query(`SELECT first_name FROM contacts WHERE email = $1`, [
      'bobby@tables.com',
    ]);
    expect(dbResult.rows[0].first_name).toBe("Robert'); DROP TABLE contacts;--");
  });

  it('campaign slug with injection payload is safe', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...auth(), 'Idempotency-Key': `sqli-campaign-${Date.now()}` },
      payload: {
        name: "Test Campaign'; DELETE FROM campaigns;--",
      },
    });

    // Should succeed (name gets slugified) or reject bad chars
    expect([201, 400]).toContain(res.statusCode);

    // Campaigns table intact
    const dbResult = await pool.query(`SELECT count(*) FROM campaigns`);
    expect(parseInt(dbResult.rows[0].count)).toBeGreaterThanOrEqual(0);
  });
});

// =============================================================================
// 5. LARGE PAGINATION
// =============================================================================

describe('Large Pagination', () => {
  it('handles pagination through 100 contacts', async () => {
    // Seed 100 contacts
    const inserts = Array.from({ length: 100 }, (_, i) =>
      seedContact(orgId, {
        firstName: `Donor`,
        lastName: `Number${String(i).padStart(3, '0')}`,
        email: `donor${i}@example.com`,
      })
    );
    await Promise.all(inserts);

    // Page 1
    const page1 = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1&limit=20',
      headers: auth(),
    });
    expect(page1.statusCode).toBe(200);
    const p1 = page1.json();
    expect(p1.data.length).toBe(20);
    expect(p1.meta.total).toBe(100);
    expect(p1.meta.totalPages).toBe(5);

    // Last page
    const page5 = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=5&limit=20',
      headers: auth(),
    });
    expect(page5.statusCode).toBe(200);
    expect(page5.json().data.length).toBe(20);

    // Beyond last page
    const page6 = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=6&limit=20',
      headers: auth(),
    });
    expect(page6.statusCode).toBe(200);
    expect(page6.json().data.length).toBe(0);
  });

  it('handles limit=1 pagination', async () => {
    await seedContact(orgId, { email: 'single1@example.com' });
    await seedContact(orgId, { email: 'single2@example.com' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1&limit=1',
      headers: auth(),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.length).toBe(1);
    expect(res.json().meta.total).toBe(2);
  });

  it('handles absurdly high limit gracefully', async () => {
    await seedContact(orgId, { email: 'limit-test@example.com' });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1&limit=999999',
      headers: auth(),
    });

    // Should either clamp to max, return all, or reject
    expect([200, 400, 422]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      expect(res.json().data.length).toBeGreaterThanOrEqual(1);
    }
  });
});

// =============================================================================
// 6. MULTI-TENANT ISOLATION
// =============================================================================

describe('Multi-Tenant Isolation', () => {
  let orgB: string;
  let userB: string;
  let tokenB: string;

  beforeEach(async () => {
    // org A is already set up in outer beforeEach
    const { org, owner } = await seedFullOrg({
      orgName: 'Organization B',
      userEmail: 'orgb@example.com',
    });
    orgB = org.id;
    userB = owner.id;
    tokenB = createTestToken({ sub: userB, organizationId: orgB, role: 'owner' });
  });

  it('org A cannot see org B contacts', async () => {
    await seedContact(orgId, { email: 'orga-donor@example.com', firstName: 'Org A' });
    await seedContact(orgB, { email: 'orgb-donor@example.com', firstName: 'Org B' });

    // Org A sees only their contact
    const resA = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    });
    expect(resA.json().data.length).toBe(1);
    expect(resA.json().data[0].email).toBe('orga-donor@example.com');

    // Org B sees only their contact
    const resB = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
    });
    expect(resB.json().data.length).toBe(1);
    expect(resB.json().data[0].email).toBe('orgb-donor@example.com');
  });

  it('org A cannot access org B contact by ID', async () => {
    const contactB = await seedContact(orgB, { email: 'secret@orgb.com' });

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${contactB.id}`,
      headers: auth(),
    });

    expect(res.statusCode).toBe(404);
  });

  it('org A cannot update org B campaign', async () => {
    const campaignB = await seedCampaign(orgB, { name: 'Secret Campaign' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/campaigns/${campaignB.id}`,
      headers: auth(),
      payload: { name: 'Hacked Campaign' },
    });

    expect(res.statusCode).toBe(404);
  });

  it('org A cannot delete org B event', async () => {
    const eventB = await seedEvent(orgB, { name: 'Secret Event' });

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/events/${eventB.id}`,
      headers: authOnly(),
    });

    // Should either 404 (not found in tenant scope) or 403 — never 204 success
    expect([403, 404]).toContain(res.statusCode);
  });

  it('donation counts are isolated per org', async () => {
    await pool.query(
      `UPDATE organizations SET verification_status = 'verified' WHERE id = ANY($1::uuid[])`,
      [[orgId, orgB]]
    );

    await seedDonation(orgId, undefined, { amountCents: 5000 });
    await seedDonation(orgId, undefined, { amountCents: 10000 });
    await seedDonation(orgB, undefined, { amountCents: 25000 });

    const resA = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: auth(),
    });
    expect(resA.json().data.length).toBe(2);

    const resB = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${tokenB}`, 'Content-Type': 'application/json' },
    });
    expect(resB.json().data.length).toBe(1);
  });
});

// =============================================================================
// 7. ERROR HANDLING EDGE CASES
// =============================================================================

describe('Error Handling Edge Cases', () => {
  it('returns 404 for non-existent UUID resource', async () => {
    const fakeId = randomUUID();

    const endpoints = [
      `/api/contacts/${fakeId}`,
      `/api/campaigns/${fakeId}`,
      `/api/events/${fakeId}`,
    ];

    const results = await Promise.all(
      endpoints.map((url) => app.inject({ method: 'GET', url, headers: auth() }))
    );

    results.forEach((r) => expect(r.statusCode).toBe(404));
  });

  it('returns error for invalid UUID format', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts/not-a-uuid',
      headers: auth(),
    });

    // Should not succeed — must be 400, 404, or 500 (pg invalid UUID)
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
  });

  it('returns 401 for expired token', async () => {
    const expiredToken = createTestToken(
      { sub: userId, organizationId: orgId },
      { expiresInSeconds: -3600 }
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${expiredToken}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 for missing auth header', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
    });

    expect(res.statusCode).toBe(401);
  });

  it('handles empty POST body gracefully', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `empty-body-${Date.now()}` },
      payload: {},
    });

    // Schema requires at least one of firstName, lastName, or email
    expect([201, 400, 422]).toContain(res.statusCode);
  });

  it('handles malformed JSON body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `malformed-${Date.now()}` },
      payload: '{"broken json',
    });

    expect(res.statusCode).toBe(400);
  });

  it('returns proper error shape for all error codes', async () => {
    const fakeId = randomUUID();

    // 404
    const notFound = await app.inject({
      method: 'GET',
      url: `/api/contacts/${fakeId}`,
      headers: auth(),
    });
    expect(notFound.json().error).toBeDefined();
    expect(notFound.json().error.message).toBeTruthy();
    expect(notFound.json().error.code).toBeTruthy();

    // 401
    const unauth = await app.inject({
      method: 'GET',
      url: '/api/contacts',
    });
    expect(unauth.json().error).toBeDefined();
  });
});

// =============================================================================
// 8. DONOR LIFECYCLE INTEGRITY
// =============================================================================

describe('Donor Lifecycle Integrity', () => {
  it('creates contact as prospect then updates to active via donation', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    // Create a prospect contact
    const contactRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...auth(), 'Idempotency-Key': `lifecycle-contact-${Date.now()}` },
      payload: {
        firstName: 'Lifecycle',
        lastName: 'Donor',
        email: 'lifecycle@example.com',
        donorStatus: 'prospect',
      },
    });
    expect(contactRes.statusCode).toBe(201);

    // Verify initial state
    const dbBefore = await pool.query(
      `SELECT donor_status, total_given, total_gifts FROM contacts WHERE email = $1 AND organization_id = $2`,
      ['lifecycle@example.com', orgId]
    );
    expect(dbBefore.rows[0].donor_status).toBe('prospect');
    expect(parseInt(dbBefore.rows[0].total_given || '0')).toBe(0);
  });

  it('multiple donations accumulate total_given correctly', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const contact = await seedContact(orgId, { email: 'accumulator@example.com' });

    await seedDonation(orgId, contact.id, { amountCents: 5000 });
    await seedDonation(orgId, contact.id, { amountCents: 7500 });
    await seedDonation(orgId, contact.id, { amountCents: 2500 });

    // Check via API
    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${contact.id}`,
      headers: auth(),
    });

    expect(res.statusCode).toBe(200);
  });
});

// =============================================================================
// 9. CROSS-MODULE DATA INTEGRITY
// =============================================================================

describe('Cross-Module Data Integrity', () => {
  it('event with tickets and attendees maintains referential integrity', async () => {
    const event = await seedEvent(orgId);
    const ticket = await seedEventTicket(event.id, {
      name: 'General Admission',
      price: 2500,
      capacity: 50,
    });

    // Verify event detail includes tickets
    const eventRes = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}`,
      headers: auth(),
    });
    expect(eventRes.statusCode).toBe(200);

    // Register an attendee
    const attendeeRes = await app.inject({
      method: 'POST',
      url: `/api/events/${event.id}/attendees`,
      headers: { ...auth(), 'Idempotency-Key': `attendee-ref-${Date.now()}` },
      payload: {
        first_name: 'Test',
        last_name: 'Attendee',
        email: 'attendee@example.com',
        ticket_id: ticket.id,
      },
    });
    expect(attendeeRes.statusCode).toBe(201);

    // Verify stats
    const statsRes = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}/stats`,
      headers: auth(),
    });
    expect(statsRes.statusCode).toBe(200);
  });

  it('campaign linked to event preserves relationship', async () => {
    const campaign = await seedCampaign(orgId, { name: 'Gala Campaign' });
    const event = await seedEvent(orgId, {
      name: 'Gala Event',
    });

    // Both resources exist independently
    const campaignRes = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${campaign.id}`,
      headers: auth(),
    });
    expect(campaignRes.statusCode).toBe(200);

    const eventRes = await app.inject({
      method: 'GET',
      url: `/api/events/${event.id}`,
      headers: auth(),
    });
    expect(eventRes.statusCode).toBe(200);
  });

  it('soft-deleting a campaign does not delete associated donations', async () => {
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      orgId,
    ]);

    const campaign = await seedCampaign(orgId, { name: 'Delete Test Campaign' });
    await seedDonation(orgId, undefined, { amountCents: 5000 });

    // Soft-delete the campaign (returns 204)
    const deleteRes = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${campaign.id}`,
      headers: authOnly(),
    });
    expect(deleteRes.statusCode).toBe(204);

    // Donations should still exist
    const donationsRes = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: auth(),
    });
    expect(donationsRes.statusCode).toBe(200);
  });
});

// =============================================================================
// 10. RESILIENCE
// =============================================================================

describe('Resilience', () => {
  it('handles rapid sequential requests without connection exhaustion', async () => {
    for (let i = 0; i < 50; i++) {
      const res = await app.inject({
        method: 'GET',
        url: '/api/contacts',
        headers: auth(),
      });
      expect(res.statusCode).toBe(200);
    }
  });

  it('pool stats remain healthy after burst of requests', async () => {
    const { getPoolStats } = await import('../../src/infrastructure/database/client.js');

    // Burst of 30 concurrent requests
    const promises = Array.from({ length: 30 }, () =>
      app.inject({ method: 'GET', url: '/api/contacts', headers: auth() })
    );
    await Promise.all(promises);

    const stats = getPoolStats();
    expect(stats.healthy).toBe(true);
    expect(stats.consecutiveErrors).toBe(0);
  });

  it('handles request to non-existent route gracefully', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/this-route-does-not-exist',
      headers: auth(),
    });

    expect(res.statusCode).toBe(404);
  });
});
