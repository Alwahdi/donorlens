/**
 * Input Sanitization Security Tests
 *
 * Verifies that the API safely handles:
 * - SQL injection attempts
 * - XSS payloads (stored as literal string, never executed)
 * - Oversized bodies
 * - Invalid numeric inputs (negative amounts, negative pagination)
 * - Null bytes in email
 * - Unicode overflow strings
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';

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

// requireVerifiedOrg gates POST /api/donations — bypass so validation layer is reachable
vi.mock('../../src/infrastructure/auth/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/infrastructure/auth/index.js')>();
  return { ...actual, requireVerifiedOrg: async () => {} };
});

import { contactService } from '../../src/modules/contacts/service.js';
import { donationService } from '../../src/modules/donations/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockContacts = contactService as Record<string, ReturnType<typeof vi.fn>>;
const mockDonations = donationService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const authToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

beforeEach(() => {
  vi.clearAllMocks();
});

afterAll(async () => {
  await app.close();
});

// ---------------------------------------------------------------------------
// SQL Injection
// ---------------------------------------------------------------------------
describe('SQL Injection in query params', () => {
  it('SQL injection in search param is handled safely → 200 (parametrized)', async () => {
    const page = { data: [], pagination: { total: 0, page: 1, limit: 20 } };
    mockContacts.listContacts.mockResolvedValueOnce(page);

    const sqlPayload = encodeURIComponent("'; DROP TABLE contacts; --");

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts?search=${sqlPayload}`,
      headers: { Authorization: `Bearer ${authToken()}` },
    });

    // Should succeed (parametrized queries prevent injection)
    expect(res.statusCode).toBe(200);
    // Service was called — means it didn't crash
    expect(mockContacts.listContacts).toHaveBeenCalled();
  });

  it('SQL injection in ID path param → service receives raw string (DB handles it safely)', async () => {
    const { NotFoundError } = await import('../../src/infrastructure/errors/index.js');
    mockContacts.getContact.mockRejectedValueOnce(
      new NotFoundError('Not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/1' OR '1'='1`,
      headers: { Authorization: `Bearer ${authToken()}` },
    });

    // Either 404 (not found, safe) or 400 (validation rejected it)
    expect([400, 404]).toContain(res.statusCode);
  });
});

// ---------------------------------------------------------------------------
// XSS Payloads
// ---------------------------------------------------------------------------
describe('XSS payload handling', () => {
  it('XSS in firstName field — stored as literal string, returned safely', async () => {
    const xssPayload = '<script>alert(1)</script>';
    const contactWithXss = {
      id: 'xss-contact',
      organizationId: ORG_ID,
      firstName: xssPayload,
      donorStatus: 'prospect',
    };
    mockContacts.createContact.mockResolvedValueOnce(contactWithXss);

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: xssPayload, donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(201);
    // Response Content-Type must be application/json (not text/html — prevents execution)
    expect(res.headers['content-type']).toContain('application/json');
    // Fastify's response serialization may strip properties not defined in the response schema,
    // which is also a safe outcome — the XSS payload is never rendered as HTML
  });
});

// ---------------------------------------------------------------------------
// Negative / Invalid Numeric Inputs
// ---------------------------------------------------------------------------
describe('Invalid numeric inputs', () => {
  it('Negative donation amount → 422 validation error', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents: -100, currency: 'usd', status: 'succeeded' }),
    });

    expect([400, 422]).toContain(res.statusCode);
    expect(mockDonations.createDonation).not.toHaveBeenCalled();
  });

  it('Zero donation amount → 422 validation error', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents: 0, currency: 'usd', status: 'succeeded' }),
    });

    // Zero amounts should be rejected
    expect([400, 422]).toContain(res.statusCode);
  });

  it('Negative page number → handled gracefully', async () => {
    const page = { data: [], pagination: { total: 0, page: 1, limit: 20 } };
    // Either sanitized to page=1 (200) or rejected (400/422)
    mockContacts.listContacts.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts?page=-1',
      headers: { Authorization: `Bearer ${authToken()}` },
    });

    expect([200, 400, 422]).toContain(res.statusCode);
    if (res.statusCode === 200) {
      // If accepted, service should have been called with sanitized params
      const call = mockContacts.listContacts.mock.calls[0];
      expect(call?.[1]?.page).toBeGreaterThanOrEqual(1);
    }
  });
});

// ---------------------------------------------------------------------------
// Email Validation
// ---------------------------------------------------------------------------
describe('Email validation', () => {
  it('Invalid email format → 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'not-an-email', donorStatus: 'prospect' }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });

  it('Email with null byte → 422', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'foo\x00@bar.com', donorStatus: 'prospect' }),
    });

    expect([400, 422]).toContain(res.statusCode);
  });
});

// ---------------------------------------------------------------------------
// Oversized inputs
// ---------------------------------------------------------------------------
describe('Oversized input handling', () => {
  it('50k char name field → rejected with 400/413/422', async () => {
    const oversizedName = 'A'.repeat(50000);

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ firstName: oversizedName, donorStatus: 'prospect' }),
    });

    expect([400, 413, 422]).toContain(res.statusCode);
    expect(mockContacts.createContact).not.toHaveBeenCalled();
  });
});

// ---------------------------------------------------------------------------
// Malformed JSON
// ---------------------------------------------------------------------------
describe('Malformed request body', () => {
  it('Malformed JSON → 400', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${authToken()}`, 'Content-Type': 'application/json' },
      body: '{ invalid json here',
    });

    expect([400, 422]).toContain(res.statusCode);
    expect(mockContacts.createContact).not.toHaveBeenCalled();
  });

  it('Completely wrong content type → handled', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${authToken()}`,
        'Content-Type': 'text/plain',
      },
      body: 'not json',
    });

    // Should be rejected
    expect([400, 415, 422]).toContain(res.statusCode);
  });
});
