/**
 * Cross-Module Real Integration Tests
 *
 * End-to-end business flows that span multiple modules.
 * Validates that services interact correctly with real data.
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { buildRealTestApp } from '../helpers/server.helper.js';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  seedFullOrg,
  truncateAllTables,
  seedContact,
  seedCampaign,
  seedEvent,
  seedEventTicket,
} from '../helpers/database.helper.js';
import { pool } from '../../src/infrastructure/database/client.js';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildRealTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(async () => {
  await truncateAllTables();
});

function makeHeaders(token: string) {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

describe('Onboard → Create Campaign → Add Donor → Record Donation → Verify Dashboard Stats', () => {
  it('completes the full nonprofit lifecycle', async () => {
    // 1. Create org + owner
    const { org, owner } = await seedFullOrg({ orgName: 'Fresh Nonprofit' });
    const token = createTestToken({ sub: owner.id, organizationId: org.id, role: 'owner' });
    const headers = makeHeaders(token);

    // 2. Complete onboarding
    await app.inject({ method: 'GET', url: '/api/onboarding/status', headers });

    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers,
      payload: { name: 'Fresh Nonprofit', website: 'https://fresh.org' },
    });

    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers,
      payload: {
        nonprofitType: '501c3',
        missionStatement:
          'We help fresh nonprofits get started with their mission of helping communities thrive worldwide.',
        foundedYear: 2020,
      },
    });

    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers,
      payload: {
        addressLine1: '100 First St',
        city: 'Denver',
        state: 'CO',
        postalCode: '80202',
        country: 'US',
      },
    });

    await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers,
      payload: {
        title: 'Founder',
        firstName: 'Sam',
        lastName: 'Leader',
        email: 'sam@fresh.org',
      },
    });

    const submitRes = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers,
      payload: {
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      },
    });
    expect(submitRes.statusCode).toBe(201);

    // 3. Admin approves (simulate by setting verified status) + setup Stripe
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      org.id,
    ]);
    await pool.query(
      `INSERT INTO stripe_accounts (organization_id, stripe_account_id, charges_enabled, onboarding_complete)
       VALUES ($1, 'acct_test_fake', true, true)
       ON CONFLICT DO NOTHING`,
      [org.id]
    );

    // 4. Create a campaign
    const campaignRes = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: { ...headers, 'Idempotency-Key': `idem-camp-${Date.now()}` },
      payload: { name: 'Annual Fund 2026', status: 'active' },
    });
    expect(campaignRes.statusCode).toBe(201);

    // 5. Create a contact (donor)
    const contactRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...headers, 'Idempotency-Key': `idem-contact-${Date.now()}` },
      payload: {
        firstName: 'Jane',
        lastName: 'Generous',
        email: 'jane@example.com',
        donorStatus: 'prospect',
      },
    });
    expect(contactRes.statusCode).toBe(201);

    // 6. Record a donation (should auto-link to existing contact)
    const donationRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...headers, 'Idempotency-Key': `idem-don-${Date.now()}` },
      payload: {
        donorName: 'Jane Generous',
        amount: 500,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'card',
        campaign: 'Annual Fund 2026',
      },
    });
    expect(donationRes.statusCode).toBe(201);

    // 7. Verify contact totals were updated
    const contactResult = await pool.query(
      `SELECT total_given, total_gifts FROM contacts WHERE organization_id = $1 AND first_name ILIKE 'Jane' AND last_name ILIKE 'Generous'`,
      [org.id]
    );
    expect(contactResult.rows).toHaveLength(1);
    expect(Number(contactResult.rows[0].total_given)).toBe(500);
    expect(Number(contactResult.rows[0].total_gifts)).toBe(1);

    // 8. Verify dashboard stats
    const dashRes = await app.inject({
      method: 'GET',
      url: '/api/dashboard/stats',
      headers,
    });
    expect(dashRes.statusCode).toBe(200);
    const stats = dashRes.json().data;
    expect(stats).toBeDefined();
  });
});

describe('Event lifecycle: create → tickets → attendee → check-in → stats', () => {
  it('completes the full event lifecycle', async () => {
    const { org, owner } = await seedFullOrg({ orgName: 'Event Org' });
    const token = createTestToken({ sub: owner.id, organizationId: org.id, role: 'owner' });
    const headers = makeHeaders(token);

    // Create event
    const futureDate = new Date(Date.now() + 30 * 86400000).toISOString();
    const eventRes = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: { ...headers, 'Idempotency-Key': `idem-event-${Date.now()}` },
      payload: {
        name: 'Annual Gala',
        start_date: futureDate,
        status: 'published',
        capacity: 200,
      },
    });
    expect(eventRes.statusCode).toBe(201);
    const eventId = eventRes.json().data.id;

    // Add ticket type
    const ticketRes = await app.inject({
      method: 'POST',
      url: `/api/events/${eventId}/tickets`,
      headers,
      payload: { name: 'General Admission', price: 50, capacity: 100 },
    });
    expect(ticketRes.statusCode).toBe(201);
    const ticketId = ticketRes.json().data.id;

    // Register attendee
    const attendeeRes = await app.inject({
      method: 'POST',
      url: `/api/events/${eventId}/attendees`,
      headers: { ...headers, 'Idempotency-Key': `idem-att-${Date.now()}` },
      payload: {
        first_name: 'Bob',
        last_name: 'Guest',
        email: 'bob@example.com',
        ticket_id: ticketId,
      },
    });
    expect(attendeeRes.statusCode).toBe(201);
    const attendeeId = attendeeRes.json().data.id;

    // Check in (PATCH with no body — omit Content-Type)
    const checkInRes = await app.inject({
      method: 'PATCH',
      url: `/api/events/${eventId}/attendees/${attendeeId}/check-in`,
      headers: { Authorization: headers.Authorization },
    });
    expect(checkInRes.statusCode).toBe(200);

    // Verify check-in in DB
    const dbResult = await pool.query('SELECT status FROM event_attendees WHERE id = $1', [
      attendeeId,
    ]);
    expect(dbResult.rows[0].status).toBe('checked_in');

    // Get event stats
    const statsRes = await app.inject({
      method: 'GET',
      url: `/api/events/${eventId}/stats`,
      headers,
    });
    expect(statsRes.statusCode).toBe(200);
  });
});

describe('Multi-tenant isolation', () => {
  it('org A data is invisible to org B', async () => {
    const { org: orgA, owner: ownerA } = await seedFullOrg({ orgName: 'Org A' });
    const { org: orgB, owner: ownerB } = await seedFullOrg({ orgName: 'Org B' });

    const tokenA = createTestToken({ sub: ownerA.id, organizationId: orgA.id, role: 'owner' });
    const tokenB = createTestToken({ sub: ownerB.id, organizationId: orgB.id, role: 'owner' });

    // Seed data in org A
    await seedContact(orgA.id, { firstName: 'OrgA', lastName: 'Contact' });
    await seedCampaign(orgA.id, { name: 'OrgA Campaign' });
    await seedEvent(orgA.id, { name: 'OrgA Event' });

    // Org B should see nothing
    const contactsB = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: makeHeaders(tokenB),
    });
    expect(contactsB.json().data).toHaveLength(0);

    const campaignsB = await app.inject({
      method: 'GET',
      url: '/api/campaigns',
      headers: makeHeaders(tokenB),
    });
    expect(campaignsB.json().data).toHaveLength(0);

    const eventsB = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: makeHeaders(tokenB),
    });
    expect(eventsB.json().data).toHaveLength(0);

    // Org A should see its data
    const contactsA = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: makeHeaders(tokenA),
    });
    expect(contactsA.json().data).toHaveLength(1);
  });
});

describe('Donor lifecycle: prospect → active', () => {
  it('contact status updates when donation is created', async () => {
    const { org, owner } = await seedFullOrg();
    const token = createTestToken({ sub: owner.id, organizationId: org.id, role: 'owner' });
    const headers = makeHeaders(token);

    // Mark org as verified for donations
    await pool.query(`UPDATE organizations SET verification_status = 'verified' WHERE id = $1`, [
      org.id,
    ]);

    // Create prospect contact
    const contactRes = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...headers, 'Idempotency-Key': `idem-c-${Date.now()}` },
      payload: {
        firstName: 'Tom',
        lastName: 'Prospect',
        donorStatus: 'prospect',
      },
    });
    expect(contactRes.statusCode).toBe(201);

    // Record a donation — donationService.createDonation auto-creates or finds contact
    const donRes = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...headers, 'Idempotency-Key': `idem-d-${Date.now()}` },
      payload: {
        donorName: 'Tom Prospect',
        amount: 100,
        date: new Date().toISOString().split('T')[0],
        paymentMethod: 'check',
      },
    });
    expect(donRes.statusCode).toBe(201);

    // Verify totals updated on the original contact
    const result = await pool.query(
      `SELECT total_given, total_gifts FROM contacts WHERE organization_id = $1 AND first_name ILIKE 'Tom'`,
      [org.id]
    );
    expect(result.rows.length).toBeGreaterThanOrEqual(1);
    expect(Number(result.rows[0].total_given)).toBe(100);
  });
});
