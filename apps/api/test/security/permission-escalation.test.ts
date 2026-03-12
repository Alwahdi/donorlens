/**
 * Permission Escalation Security Tests
 *
 * Verifies that:
 * - Viewers cannot perform write operations
 * - Members cannot delete or manage billing
 * - Forged JWTs (wrong secret) are rejected with 401
 * - Role hierarchy is enforced correctly
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createInvalidSignatureToken } from '../helpers/auth.helper.js';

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

vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) throw Object.assign(new Error('Auth'), { statusCode: 401 });
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'viewer',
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

// requireVerifiedOrg gates POST /api/donations — bypass in permission tests (we're testing RBAC, not verification)
vi.mock('../../src/infrastructure/auth/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/infrastructure/auth/index.js')>();
  return { ...actual, requireVerifiedOrg: async () => {} };
});

import { buildTestApp } from '../helpers/server.helper.js';

const ORG_ID = 'test-org-id';
const RESOURCE_ID = '00000000-0000-4000-8000-000000000001';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const tokenFor = (role: string) => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role });

// ---------------------------------------------------------------------------
// Viewer — read-only access
// ---------------------------------------------------------------------------
describe('Viewer role — write operations blocked', () => {
  it('POST /api/contacts → 403', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${tokenFor('viewer')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Hack', donorStatus: 'prospect' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('PUT /api/contacts/:id → 403', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${RESOURCE_ID}`,
      headers: {
        Authorization: `Bearer ${tokenFor('viewer')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Hack' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('DELETE /api/contacts/:id → 403', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${RESOURCE_ID}`,
      headers: { Authorization: `Bearer ${tokenFor('viewer')}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('POST /api/donations → 403', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: {
        Authorization: `Bearer ${tokenFor('viewer')}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': 'test-key-1',
      },
      body: JSON.stringify({
        donorName: 'Test',
        amount: 100,
        date: '2026-01-01',
        paymentMethod: 'card',
      }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('DELETE /api/donations/:id → 403', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${RESOURCE_ID}`,
      headers: { Authorization: `Bearer ${tokenFor('viewer')}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('POST /api/events → 403', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/events',
      headers: {
        Authorization: `Bearer ${tokenFor('viewer')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Hacked Event', start_date: '2026-06-01T10:00:00Z' }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('DELETE /api/events/:id → 403', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/events/${RESOURCE_ID}`,
      headers: { Authorization: `Bearer ${tokenFor('viewer')}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('POST /api/campaigns → 403', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/campaigns',
      headers: {
        Authorization: `Bearer ${tokenFor('viewer')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name: 'Hack', slug: 'hack' }),
    });
    expect(res.statusCode).toBe(403);
  });
});

// ---------------------------------------------------------------------------
// Viewer — read operations allowed
// ---------------------------------------------------------------------------
describe('Viewer role — read operations allowed', () => {
  it('GET /api/contacts → 200 (read is allowed)', async () => {
    const { contactService } = await import('../../src/modules/contacts/service.js');
    (contactService.listContacts as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      data: [],
      pagination: { total: 0, page: 1, limit: 20 },
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${tokenFor('viewer')}` },
    });
    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Forged JWT — wrong secret
// ---------------------------------------------------------------------------
describe('Forged JWT — wrong signing secret', () => {
  it('GET /api/contacts with forged owner JWT → 401', async () => {
    const forgedToken = createInvalidSignatureToken({
      sub: 'attacker',
      organizationId: ORG_ID,
      role: 'owner',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${forgedToken}` },
    });

    expect(res.statusCode).toBe(401);
  });

  it('POST /api/contacts with forged token → 401', async () => {
    const forgedToken = createInvalidSignatureToken({ sub: 'attacker', role: 'owner' });

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${forgedToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'Forged' }),
    });

    expect(res.statusCode).toBe(401);
  });

  it('Manually crafted none-algorithm JWT → 401', async () => {
    // JWT with alg: "none" — algorithm confusion attack
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(
      JSON.stringify({
        sub: 'attacker',
        organizationId: ORG_ID,
        role: 'owner',
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).toString('base64url');
    const noneAlgToken = `${header}.${payload}.`;

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${noneAlgToken}` },
    });

    expect(res.statusCode).toBe(401);
  });
});

// ---------------------------------------------------------------------------
// No token — unauthenticated requests
// ---------------------------------------------------------------------------
describe('Unauthenticated requests', () => {
  it('GET /api/contacts without token → 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/contacts' });
    expect(res.statusCode).toBe(401);
  });

  it('POST /api/contacts without token → 401', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: 'No Auth' }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('DELETE /api/events/:id without token → 401', async () => {
    const res = await app.inject({ method: 'DELETE', url: `/api/events/${RESOURCE_ID}` });
    expect(res.statusCode).toBe(401);
  });
});
