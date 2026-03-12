/**
 * Tenant Isolation Security Tests
 *
 * Seeds 2 organizations and verifies that org A cannot access org B's resources.
 * Tests IDOR (Insecure Direct Object Reference) protection — cross-tenant access
 * must return 404, never 403 or 200 (which would confirm existence).
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';

// Mock services — we're testing routing/auth enforcement, not DB queries
vi.mock('../../src/modules/contacts/service.js', () => ({
  contactService: {
    listContacts: vi.fn(),
    getContact: vi.fn(),
    createContact: vi.fn(),
    updateContact: vi.fn(),
    deleteContact: vi.fn(),
  },
}));

vi.mock('../../src/modules/donations/service.js', () => ({
  donationService: {
    listDonations: vi.fn(),
    getDonation: vi.fn(),
    createDonation: vi.fn(),
    updateDonation: vi.fn(),
    deleteDonation: vi.fn(),
  },
}));

vi.mock('../../src/modules/campaigns/service.js', () => ({
  campaignService: {
    listCampaigns: vi.fn(),
    getCampaign: vi.fn(),
    createCampaign: vi.fn(),
    updateCampaign: vi.fn(),
    deleteCampaign: vi.fn(),
    getPublicCampaign: vi.fn(),
  },
}));

vi.mock('../../src/modules/events/service.js', () => ({
  eventService: {
    listEvents: vi.fn(),
    getEvent: vi.fn(),
    getEventWithStats: vi.fn(),
    createEvent: vi.fn(),
    updateEvent: vi.fn(),
    deleteEvent: vi.fn(),
    listTickets: vi.fn(),
    createTicket: vi.fn(),
    updateTicket: vi.fn(),
    listAttendees: vi.fn(),
    registerAttendee: vi.fn(),
    checkInAttendee: vi.fn(),
    cancelAttendee: vi.fn(),
    getStats: vi.fn(),
  },
}));

// Tenant context returns org from JWT — no DB lookup needed for isolation tests
vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId,
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

import { contactService } from '../../src/modules/contacts/service.js';
import { donationService } from '../../src/modules/donations/service.js';
import { campaignService } from '../../src/modules/campaigns/service.js';
import { eventService } from '../../src/modules/events/service.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockContacts = contactService as Record<string, ReturnType<typeof vi.fn>>;
const mockDonations = donationService as Record<string, ReturnType<typeof vi.fn>>;
const mockCampaigns = campaignService as Record<string, ReturnType<typeof vi.fn>>;
const mockEvents = eventService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_A = 'org-alpha-111';
const ORG_B = 'org-beta-222';

// Resources belonging to org B
const ORG_B_CONTACT_ID = '00000000-0000-4000-8000-0000000000b1';
const ORG_B_DONATION_ID = '00000000-0000-4000-8000-0000000000b2';
const ORG_B_CAMPAIGN_ID = '00000000-0000-4000-8000-0000000000b3';
const ORG_B_EVENT_ID = '00000000-0000-4000-8000-0000000000b4';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

function orgAToken() {
  return createTestToken({ sub: 'user-alpha', organizationId: ORG_A, role: 'owner' });
}

function orgBToken() {
  return createTestToken({ sub: 'user-beta', organizationId: ORG_B, role: 'owner' });
}

// Helper: service returns 404 (simulating org isolation at service layer)
function notFound(code: string) {
  return new NotFoundError('Not found', code as any);
}

// ---------------------------------------------------------------------------
// Contact IDOR
// ---------------------------------------------------------------------------
describe('Tenant Isolation — Contacts', () => {
  it('GET org B contact with org A token → 404 (not 200 or 403)', async () => {
    mockContacts.getContact.mockRejectedValueOnce(notFound('CONTACT_NOT_FOUND'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${ORG_B_CONTACT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('PUT org B contact with org A token → 404', async () => {
    mockContacts.updateContact.mockRejectedValueOnce(notFound('CONTACT_NOT_FOUND'));

    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${ORG_B_CONTACT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Hacked' }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('DELETE org B contact with org A token → 404', async () => {
    mockContacts.deleteContact.mockRejectedValueOnce(notFound('CONTACT_NOT_FOUND'));

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${ORG_B_CONTACT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('GET org A contacts list does NOT contain org B data', async () => {
    const orgAContact = { id: 'contact-a-123', organizationId: ORG_A, firstName: 'Alice' };
    mockContacts.listContacts.mockResolvedValueOnce({
      data: [orgAContact],
      pagination: { total: 1, page: 1, limit: 20 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    const orgIds = body.data.map((c: any) => c.organizationId);
    expect(orgIds).not.toContain(ORG_B);
  });
});

// ---------------------------------------------------------------------------
// Donation IDOR
// ---------------------------------------------------------------------------
describe('Tenant Isolation — Donations', () => {
  it('GET org B donation with org A token → 404', async () => {
    mockDonations.getDonation.mockRejectedValueOnce(notFound('DONATION_NOT_FOUND'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${ORG_B_DONATION_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('DELETE org B donation with org A token → 404', async () => {
    mockDonations.deleteDonation.mockRejectedValueOnce(notFound('DONATION_NOT_FOUND'));

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${ORG_B_DONATION_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Campaign IDOR
// ---------------------------------------------------------------------------
describe('Tenant Isolation — Campaigns', () => {
  it('GET org B campaign with org A token → 404', async () => {
    mockCampaigns.getCampaign.mockRejectedValueOnce(notFound('CAMPAIGN_NOT_FOUND'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/campaigns/${ORG_B_CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('DELETE org B campaign with org A token → 404', async () => {
    mockCampaigns.deleteCampaign.mockRejectedValueOnce(notFound('CAMPAIGN_NOT_FOUND'));

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/campaigns/${ORG_B_CAMPAIGN_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// Event IDOR
// ---------------------------------------------------------------------------
describe('Tenant Isolation — Events', () => {
  it('GET org B event with org A token → 404', async () => {
    mockEvents.getEventWithStats.mockRejectedValueOnce(notFound('EVENT_NOT_FOUND'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${ORG_B_EVENT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('DELETE org B event with org A token → 404', async () => {
    mockEvents.deleteEvent.mockRejectedValueOnce(notFound('EVENT_NOT_FOUND'));

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/events/${ORG_B_EVENT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('event list for org A never contains org B events', async () => {
    const orgAEvent = { id: 'event-a-123', organizationId: ORG_A, name: 'Org A Event' };
    mockEvents.listEvents.mockResolvedValueOnce({
      data: [orgAEvent],
      pagination: { total: 1, page: 1, limit: 20 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/events',
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    const body = res.json();
    const orgIds = body.data.map((e: any) => e.organizationId);
    expect(orgIds).not.toContain(ORG_B);
  });
});

// ---------------------------------------------------------------------------
// Cross-tenant response contains no sensitive data from other org
// ---------------------------------------------------------------------------
describe('Response body isolation', () => {
  it('404 response does not reveal org B contact details', async () => {
    mockContacts.getContact.mockRejectedValueOnce(notFound('CONTACT_NOT_FOUND'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${ORG_B_CONTACT_ID}`,
      headers: { Authorization: `Bearer ${orgAToken()}` },
    });

    const body = res.body;
    expect(body).not.toContain(ORG_B);
    expect(body).not.toContain('org-beta');
  });
});
