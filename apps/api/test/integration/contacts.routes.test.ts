/**
 * Contact Routes Integration Tests
 *
 * Tests the full HTTP pipeline for /api/contacts using Fastify inject().
 * Services are mocked — no real DB queries for route-level tests.
 * Tenant context is mocked to bypass DB membership lookup.
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

// Mock service layer
vi.mock('../../src/modules/contacts/service.js', () => ({
  contactService: {
    listContacts: vi.fn(),
    getContact: vi.fn(),
    createContact: vi.fn(),
    updateContact: vi.fn(),
    deleteContact: vi.fn(),
  },
}));

// Mock tenant context — bypass DB membership check
vi.mock('../../src/infrastructure/tenant/context.js', () => ({
  requireTenantContext: () => async (req: any) => {
    if (!req.user) {
      throw Object.assign(new Error('Auth required'), { statusCode: 401 });
    }
    req.tenant = {
      organizationId: req.user.organizationId || 'test-org-id',
      userId: req.user.id || req.user.sub,
      role: req.user.role || 'owner',
    };
  },
  invalidateOrganizationMembershipCache: vi.fn(),
}));

// Mock audit log
vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

// Mock idempotency key
vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

// Mock interaction service (used by GET /api/contacts/:id)
vi.mock('../../src/modules/contacts/interaction.service.js', () => ({
  interactionService: {
    listInteractions: vi.fn(),
    createInteraction: vi.fn(),
    deleteInteraction: vi.fn(),
    getUpcomingFollowUpCount: vi.fn().mockResolvedValue(0),
  },
}));

import { contactService } from '../../src/modules/contacts/service.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = contactService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const CONTACT_ID = '00000000-0000-4000-8000-000000000001';
const mockContact = {
  id: CONTACT_ID,
  organizationId: ORG_ID,
  firstName: 'Jane',
  lastName: 'Doe',
  email: 'jane@example.com',
  donorStatus: 'active',
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

function ownerToken() {
  return createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
}

function viewerToken() {
  return createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });
}

// ---------------------------------------------------------------------------
// GET /api/contacts
// ---------------------------------------------------------------------------
describe('GET /api/contacts', () => {
  it('401 with no Authorization header', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/contacts' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 with valid owner token', async () => {
    const page = {
      data: [mockContact],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listContacts.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.data[0].id).toBe(CONTACT_ID);
  });

  it('200 with viewer token (read permission)', async () => {
    const page = { data: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 0 } };
    mockService.listContacts.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts',
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// GET /api/contacts/:id
// ---------------------------------------------------------------------------
describe('GET /api/contacts/:id', () => {
  it('200 with correct contact', async () => {
    mockService.getContact.mockResolvedValueOnce(mockContact);

    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe(CONTACT_ID);
  });

  it('404 when contact not found', async () => {
    mockService.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/contacts/00000000-0000-4000-8000-000000000099',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for cross-org access (not 403)', async () => {
    mockService.getContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// POST /api/contacts
// ---------------------------------------------------------------------------
describe('POST /api/contacts', () => {
  it('403 with viewer token (no create permission)', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${viewerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Alice', donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createContact.mockResolvedValueOnce(mockContact);

    const res = await app.inject({
      method: 'POST',
      url: '/api/contacts',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Jane', donorStatus: 'prospect' }),
    });

    expect(res.statusCode).toBe(201);
    expect(res.headers['location']).toContain(CONTACT_ID);
  });
});

// ---------------------------------------------------------------------------
// PUT /api/contacts/:id
// ---------------------------------------------------------------------------
describe('PUT /api/contacts/:id', () => {
  it('403 with viewer token (no update permission)', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: {
        Authorization: `Bearer ${viewerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Updated' }),
    });

    expect(res.statusCode).toBe(403);
  });

  it('200 with owner token and valid update', async () => {
    mockService.updateContact.mockResolvedValueOnce({ ...mockContact, firstName: 'Updated' });

    const res = await app.inject({
      method: 'PUT',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'Updated' }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.firstName).toBe('Updated');
  });

  it('404 when contact not found', async () => {
    mockService.updateContact.mockRejectedValueOnce(
      new NotFoundError('Donor not found', 'CONTACT_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'PUT',
      url: '/api/contacts/00000000-0000-4000-8000-000000000099',
      headers: {
        Authorization: `Bearer ${ownerToken()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ firstName: 'X' }),
    });

    expect(res.statusCode).toBe(404);
  });
});

// ---------------------------------------------------------------------------
// DELETE /api/contacts/:id
// ---------------------------------------------------------------------------
describe('DELETE /api/contacts/:id', () => {
  it('403 with viewer token (no delete permission)', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });

    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteContact.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/contacts/${CONTACT_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });
});
