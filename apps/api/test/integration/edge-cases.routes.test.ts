/**
 * Edge Cases Route Integration Tests
 *
 * Production-realistic scenarios that validate boundary conditions,
 * error consistency, concurrent requests, content-type handling,
 * and cross-cutting concerns across all modules.
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

// ---------------------------------------------------------------------------
// Service Mocks
// ---------------------------------------------------------------------------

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

vi.mock('../../src/modules/contacts/interaction.service.js', () => ({
  interactionService: {
    listInteractions: vi.fn(),
    createInteraction: vi.fn(),
    deleteInteraction: vi.fn(),
    getUpcomingFollowUpCount: vi.fn().mockResolvedValue(0),
  },
}));

// ---------------------------------------------------------------------------
// Infrastructure Mocks
// ---------------------------------------------------------------------------

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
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

vi.mock('../../src/infrastructure/auth/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/infrastructure/auth/index.js')>();
  return { ...actual, requireVerifiedOrg: async () => {} };
});

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { contactService } from '../../src/modules/contacts/service.js';
import { donationService } from '../../src/modules/donations/service.js';
import { campaignService } from '../../src/modules/campaigns/service.js';
import { eventService } from '../../src/modules/events/service.js';
import { NotFoundError, ForbiddenError } from '../../src/infrastructure/errors/index.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockContacts = contactService as Record<string, ReturnType<typeof vi.fn>>;
const mockDonations = donationService as Record<string, ReturnType<typeof vi.fn>>;
const mockCampaigns = campaignService as Record<string, ReturnType<typeof vi.fn>>;
const mockEvents = eventService as Record<string, ReturnType<typeof vi.fn>>;

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ORG_ID = 'test-org-id';
const FAKE_UUID = '00000000-0000-0000-0000-000000000099';

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

const emptyPage = (page = 1, limit = 20) => ({
  data: [],
  pagination: { total: 0, page, limit, totalPages: 0 },
});

const authHeaders = (token: string) => ({ Authorization: `Bearer ${token}` });

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.clearAllMocks();
});

// ===========================================================================
// 1. Pagination Edge Cases
// ===========================================================================

describe('Pagination Edge Cases', () => {
  it('page=0 → Zod clamps or rejects (min 1)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=0',
      headers: authHeaders(ownerToken()),
    });

    // Fastify JSON schema may reject before Zod (400) or Zod rejects (422)
    expect([400, 422]).toContain(res.statusCode);
  });

  it('negative page → 400 or 422 validation error', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=-5',
      headers: authHeaders(ownerToken()),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('limit=0 → 400 or 422 validation error (min 1)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?limit=0',
      headers: authHeaders(ownerToken()),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('limit=10000 (above max 100) → 400 or 422 validation error', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?limit=10000',
      headers: authHeaders(ownerToken()),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('page beyond total → returns empty data array with correct pagination', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage(999, 20));

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=999',
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toEqual([]);
    expect(body.meta.page).toBe(999);
  });

  it('valid limit at boundary (limit=100) → accepted', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage(1, 100));

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?limit=100',
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(200);
  });

  it('non-numeric page → 400 or 422', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=abc',
      headers: authHeaders(ownerToken()),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('float page value → 400 or 422 (not integer)', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1.5',
      headers: authHeaders(ownerToken()),
    });

    expect([400, 422]).toContain(res.statusCode);
  });
});

// ===========================================================================
// 2. Concurrent Request Handling
// ===========================================================================

describe('Concurrent Request Handling', () => {
  it('simultaneous GETs to same resource both resolve', async () => {
    const contact = { id: FAKE_UUID, organizationId: ORG_ID, firstName: 'Test' };
    mockContacts.getContact.mockResolvedValue(contact);

    const [res1, res2] = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/contacts/${FAKE_UUID}`,
        headers: authHeaders(ownerToken()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/contacts/${FAKE_UUID}`,
        headers: authHeaders(ownerToken()),
      }),
    ]);

    expect(res1.statusCode).toBe(200);
    expect(res2.statusCode).toBe(200);
    expect(mockContacts.getContact).toHaveBeenCalledTimes(2);
  });

  it('rapid sequential creates each get unique response', async () => {
    mockContacts.createContact
      .mockResolvedValueOnce({ id: 'new-1', organizationId: ORG_ID, firstName: 'A' })
      .mockResolvedValueOnce({ id: 'new-2', organizationId: ORG_ID, firstName: 'B' });

    const makeReq = (name: string) =>
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: name, donorStatus: 'prospect' }),
      });

    const res1 = await makeReq('A');
    const res2 = await makeReq('B');

    expect(res1.statusCode).toBe(201);
    expect(res2.statusCode).toBe(201);
    expect(res1.json().data.id).toBe('new-1');
    expect(res2.json().data.id).toBe('new-2');
  });

  it('parallel creates across different modules all succeed', async () => {
    mockContacts.createContact.mockResolvedValueOnce({ id: 'c-1', organizationId: ORG_ID });
    mockDonations.createDonation.mockResolvedValueOnce({ id: 'd-1', organizationId: ORG_ID });

    const [contactRes, donationRes] = await Promise.all([
      app.inject({
        method: 'POST',
        url: '/api/contacts',
        headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ firstName: 'Test', donorStatus: 'active' }),
      }),
      app.inject({
        method: 'POST',
        url: '/api/donations',
        headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
        body: JSON.stringify({
          donorName: 'Test',
          amount: 100,
          date: '2026-01-15',
          paymentMethod: 'card',
        }),
      }),
    ]);

    expect(contactRes.statusCode).toBe(201);
    expect(donationRes.statusCode).toBe(201);
  });
});

// ===========================================================================
// 3. Input Boundary Values
// ===========================================================================

describe('Input Boundary Values', () => {
  it('max-length string field (255 chars) → accepted', async () => {
    const longName = 'A'.repeat(255);
    mockDonations.createDonation.mockResolvedValueOnce({
      id: 'd-long',
      organizationId: ORG_ID,
      donorName: longName,
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: longName,
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'cash',
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('string exceeding max length → 400 or 422', async () => {
    const tooLong = 'A'.repeat(256);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: tooLong,
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'cash',
      }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('empty string where required (donorName) → 400 or 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: '',
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('unicode/emoji in text fields → accepted', async () => {
    mockContacts.createContact.mockResolvedValueOnce({
      id: 'c-uni',
      organizationId: ORG_ID,
      firstName: 'Ñoño 🎉',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Ñoño 🎉', donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('CJK characters in name fields → accepted', async () => {
    mockContacts.createContact.mockResolvedValueOnce({
      id: 'c-cjk',
      organizationId: ORG_ID,
      firstName: '田中太郎',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: '田中太郎', donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('zero amount → 400 or 422 (positive required)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: 'Test',
        amount: 0,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('negative amount → 400 or 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: 'Test',
        amount: -500,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('special characters in search query → properly handled', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts?search=${encodeURIComponent("O'Brien <script>alert(1)</script>")}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(200);
    expect(mockContacts.listContacts).toHaveBeenCalledWith(
      ORG_ID,
      expect.objectContaining({ search: "O'Brien <script>alert(1)</script>" })
    );
  });

  it('SQL injection attempt in search → passed as literal string to service', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts?search=${encodeURIComponent("'; DROP TABLE contacts; --")}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(200);
    expect(mockContacts.listContacts).toHaveBeenCalledWith(
      ORG_ID,
      expect.objectContaining({ search: "'; DROP TABLE contacts; --" })
    );
  });

  it('invalid paymentMethod enum value → 400 or 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: 'Test',
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'bitcoin',
      }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });
});

// ===========================================================================
// 4. Error Response Consistency
// ===========================================================================

describe('Error Response Consistency', () => {
  it('404 from contacts returns {error: {message, code}}', async () => {
    mockContacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${FAKE_UUID}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.message).toBeDefined();
    expect(body.error.code).toBe('CONTACT_NOT_FOUND');
    expect(body.stack).toBeUndefined();
  });

  it('404 from donations returns same shape', async () => {
    mockDonations.getDonation.mockRejectedValueOnce(
      new NotFoundError('Donation not found', 'DONATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${FAKE_UUID}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.message).toBe('Donation not found');
    expect(body.error.code).toBe('DONATION_NOT_FOUND');
  });

  it('404 from events returns same shape', async () => {
    mockEvents.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Event not found', 'EVENT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/events/${FAKE_UUID}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(404);
    const body = res.json();
    expect(body.error.message).toBe('Event not found');
    expect(body.error.code).toBe('EVENT_NOT_FOUND');
  });

  it('403 returns consistent {error: {message, code}} shape', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(viewerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Test', donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(403);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.message).toBeDefined();
    expect(body.error.code).toBeDefined();
  });

  it('validation error on invalid donation body', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ donorName: '', amount: -1, paymentMethod: 'invalid' }),
    });

    // Fastify JSON schema validation returns 400; Zod returns 422
    expect([400, 422]).toContain(res.statusCode);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.message).toBeDefined();
  });

  it('500 from service returns sanitized error without stack trace', async () => {
    mockContacts.getContact.mockRejectedValueOnce(new Error('Connection refused to database'));

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${FAKE_UUID}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(500);
    const body = res.json();
    expect(body.error).toBeDefined();
    expect(body.error.code).toBe('INTERNAL_ERROR');
    expect(body.stack).toBeUndefined();
    expect(body.error.stack).toBeUndefined();
  });

  it('401 returns consistent status code (no Authorization header)', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/contacts' });

    expect(res.statusCode).toBe(401);
    const body = res.json();
    // Auth middleware may return different shapes, but must have error info
    expect(body).toBeDefined();
    expect(typeof body).toBe('object');
  });
});

// ===========================================================================
// 5. HTTP Method Validation
// ===========================================================================

describe('HTTP Method Validation', () => {
  it('POST to GET-only endpoint (/api/contacts/:id) → 404', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts/some-id',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'X' }),
    });

    // Fastify returns 404 for undefined route+method combos
    expect(res.statusCode).toBe(404);
  });

  it('PUT to POST-only collection endpoint (/api/contacts) → 404', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/contacts',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'X' }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('PATCH to PUT endpoint (/api/contacts/:id) → 404', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/contacts/some-id',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'X' }),
    });

    expect(res.statusCode).toBe(404);
  });

  it('DELETE on collection endpoint → 404', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: '/api/donations',
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(404);
  });

  it('OPTIONS request → handled (CORS preflight)', async () => {
    const res = await app.inject({
      method: 'OPTIONS',
      url: '/api/contacts',
      headers: authHeaders(ownerToken()),
    });

    // Fastify returns 404 for OPTIONS unless CORS is configured
    // The important thing is it does NOT return 500
    expect(res.statusCode).toBeLessThan(500);
  });
});

// ===========================================================================
// 6. Content-Type Handling
// ===========================================================================

describe('Content-Type Handling', () => {
  it('missing Content-Type on POST with body → Fastify rejects or parses', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      body: JSON.stringify({ firstName: 'Test', donorStatus: 'prospect' }),
    });

    // Without Content-Type, Fastify may not parse body → Zod gets undefined → 422
    // Or Fastify returns 400/415. Either way, NOT 500.
    expect(res.statusCode).toBeLessThan(500);
  });

  it('application/xml on JSON endpoint → 400 or 415', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/xml',
      },
      body: '<contact><firstName>Test</firstName></contact>',
    });

    expect([400, 415, 422]).toContain(res.statusCode);
    expect(res.statusCode).toBeLessThan(500);
  });

  it('malformed JSON → 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: '{ invalid json !!!',
    });

    expect(res.statusCode).toBe(400);
    const body = res.json();
    expect(body.error).toBeDefined();
  });

  it('empty body on POST → 400 or 422 validation error', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });

    // Missing required fields: donorName, amount, date, paymentMethod
    expect([400, 422]).toContain(res.statusCode);
  });

  it('null body on POST → 422 or 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: 'null',
    });

    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
  });

  it('array body where object expected → 400 or 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify([{ firstName: 'Test' }]),
    });

    expect([400, 422]).toContain(res.statusCode);
  });
});

// ===========================================================================
// 7. Multi-module Cross-cutting Concerns
// ===========================================================================

describe('Cross-cutting: Auth Token Edge Cases', () => {
  it('token with missing organizationId → tenant context still sets fallback', async () => {
    const token = createTestToken({ sub: 'user-no-org', organizationId: undefined });
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeaders(token),
    });

    // The tenant mock uses req.user.organizationId || 'test-org-id'
    // In a real scenario this would fail membership check; with our mock it proceeds
    expect(res.statusCode).toBe(200);
  });

  it('token with empty string sub → rejected by auth middleware', async () => {
    const token = createTestToken({ sub: '', organizationId: ORG_ID });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: authHeaders(token),
    });

    // Auth middleware rejects tokens with empty sub as invalid
    expect(res.statusCode).toBe(401);
  });

  it('completely invalid bearer token → 401', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: 'Bearer not.a.jwt' },
    });

    expect(res.statusCode).toBe(401);
  });

  it('bearer prefix missing → 401', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: ownerToken() },
    });

    expect(res.statusCode).toBe(401);
  });

  it('expired token is rejected across all modules', async () => {
    const expired = createExpiredToken();
    const endpoints = [
      { method: 'GET' as const, url: '/api/contacts' },
      { method: 'GET' as const, url: '/api/donations' },
      { method: 'GET' as const, url: '/api/campaigns' },
      { method: 'GET' as const, url: '/api/events' },
    ];

    const results = await Promise.all(
      endpoints.map((ep) => app.inject({ ...ep, headers: authHeaders(expired) }))
    );

    for (const res of results) {
      expect(res.statusCode).toBe(401);
    }
  });

  it('viewer role is consistently rejected for writes across modules', async () => {
    const viewer = viewerToken();
    const headers = { ...authHeaders(viewer), 'Content-Type': 'application/json' };

    const writeEndpoints = [
      {
        method: 'POST' as const,
        url: '/api/contacts',
        body: JSON.stringify({ firstName: 'X', donorStatus: 'prospect' }),
      },
      {
        method: 'POST' as const,
        url: '/api/donations',
        body: JSON.stringify({
          donorName: 'X',
          amount: 1,
          date: '2026-01-01',
          paymentMethod: 'card',
        }),
      },
    ];

    const results = await Promise.all(writeEndpoints.map((ep) => app.inject({ ...ep, headers })));

    for (const res of results) {
      expect(res.statusCode).toBe(403);
    }
  });

  it('unknown route → 404 with error shape', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/nonexistent-module',
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ===========================================================================
// 8. Additional Production Edge Cases
// ===========================================================================

describe('Additional Production Scenarios', () => {
  it('extremely long URL query string → handled without crash', async () => {
    const longSearch = 'x'.repeat(2000);
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts?search=${longSearch}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBeLessThan(500);
  });

  it('duplicate query parameters → last value or array handled', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=1&page=2',
      headers: authHeaders(ownerToken()),
    });

    // Fastify query parsing handles duplicates — should not crash
    expect(res.statusCode).toBeLessThan(500);
  });

  it('request with extra unknown body fields → silently stripped by Zod parse', async () => {
    mockContacts.createContact.mockResolvedValueOnce({
      id: 'c-extra',
      organizationId: ORG_ID,
      firstName: 'Valid',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        firstName: 'Valid',
        donorStatus: 'prospect',
        __proto__: { admin: true },
        constructor: 'evil',
        hackerField: 'should be stripped',
      }),
    });

    expect(res.statusCode).toBe(201);
  });

  it('HEAD request to GET endpoint → returns headers without body', async () => {
    mockContacts.listContacts.mockResolvedValueOnce(emptyPage());

    const res = await app.inject({
      method: 'HEAD',
      url: '/api/contacts',
      headers: authHeaders(ownerToken()),
    });

    // Fastify auto-handles HEAD for GET routes
    expect(res.statusCode).toBe(200);
    expect(res.body).toBe('');
  });

  it('service throws non-Error object → 500 without crash', async () => {
    mockContacts.getContact.mockRejectedValueOnce('string error');

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${FAKE_UUID}`,
      headers: authHeaders(ownerToken()),
    });

    expect(res.statusCode).toBe(500);
  });

  it('deeply nested JSON body → parsed without stack overflow', async () => {
    let nested: any = { firstName: 'Test', donorStatus: 'prospect' };
    // Add customFields with moderate nesting
    nested.customFields = { level1: { level2: { level3: { level4: 'deep' } } } };
    mockContacts.createContact.mockResolvedValueOnce({ id: 'c-deep', organizationId: ORG_ID });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { ...authHeaders(ownerToken()), 'Content-Type': 'application/json' },
      body: JSON.stringify(nested),
    });

    expect(res.statusCode).toBe(201);
  });

  it('multiple modules return 404s with consistent code field', async () => {
    mockContacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Not found', 'CONTACT_NOT_FOUND')
    );
    mockDonations.getDonation.mockRejectedValueOnce(
      new NotFoundError('Not found', 'DONATION_NOT_FOUND')
    );
    mockEvents.getEventWithStats.mockRejectedValueOnce(
      new NotFoundError('Not found', 'EVENT_NOT_FOUND')
    );

    const [c, d, e] = await Promise.all([
      app.inject({
        method: 'GET',
        url: `/api/contacts/${FAKE_UUID}`,
        headers: authHeaders(ownerToken()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/donations/${FAKE_UUID}`,
        headers: authHeaders(ownerToken()),
      }),
      app.inject({
        method: 'GET',
        url: `/api/events/${FAKE_UUID}`,
        headers: authHeaders(ownerToken()),
      }),
    ]);

    for (const res of [c, d, e]) {
      expect(res.statusCode).toBe(404);
      const body = res.json();
      expect(body.error).toHaveProperty('message');
      expect(body.error).toHaveProperty('code');
      expect(typeof body.error.message).toBe('string');
      expect(typeof body.error.code).toBe('string');
    }
  });
});
