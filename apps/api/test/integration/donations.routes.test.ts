/**
 * Donation Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';
import { NotFoundError } from '../../src/infrastructure/errors/index.js';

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

vi.mock('../../src/infrastructure/auth/index.js', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/infrastructure/auth/index.js')>();
  return { ...actual, requireVerifiedOrg: async () => {} };
});

import { donationService } from '../../src/modules/donations/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = donationService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';
const DONATION_ID = '00000000-0000-4000-8000-000000000002';
const mockDonation = {
  id: DONATION_ID,
  organizationId: ORG_ID,
  amountCents: 10000,
  currency: 'usd',
  status: 'succeeded',
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });
const viewerToken = () =>
  createTestToken({ sub: 'user-2', organizationId: ORG_ID, role: 'viewer' });

describe('GET /api/donations', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/donations' });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns donation list', async () => {
    const page = {
      data: [mockDonation],
      pagination: { total: 1, page: 1, limit: 20, totalPages: 1 },
    };
    mockService.listDonations.mockResolvedValueOnce(page);

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data[0].id).toBe(DONATION_ID);
  });
});

describe('GET /api/donations/:id', () => {
  it('200 returns donation', async () => {
    mockService.getDonation.mockResolvedValueOnce(mockDonation);

    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${DONATION_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 for unknown donation', async () => {
    mockService.getDonation.mockRejectedValueOnce(
      new NotFoundError('Donation not found', 'DONATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/00000000-0000-4000-8000-000000000099',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('404 for cross-org access (IDOR is 404, not 403)', async () => {
    mockService.getDonation.mockRejectedValueOnce(
      new NotFoundError('Donation not found', 'DONATION_NOT_FOUND')
    );

    const crossOrgToken = createTestToken({
      sub: 'user-3',
      organizationId: 'other-org',
      role: 'owner',
    });
    const res = await app.inject({
      method: 'GET',
      url: `/api/donations/${DONATION_ID}`,
      headers: { Authorization: `Bearer ${crossOrgToken}` },
    });

    expect(res.statusCode).toBe(404);
  });
});

describe('POST /api/donations', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${viewerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: 'Test',
        amount: 5000,
        date: '2026-01-15',
        paymentMethod: 'card',
      }),
    });
    expect(res.statusCode).toBe(403);
  });

  it('201 with owner token and valid body', async () => {
    mockService.createDonation.mockResolvedValueOnce(mockDonation);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donorName: 'Test Donor',
        amount: 5000,
        date: '2026-01-15',
        paymentMethod: 'card',
      }),
    });

    expect(res.statusCode).toBe(201);
  });
});

describe('DELETE /api/donations/:id', () => {
  it('403 with viewer role', async () => {
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${DONATION_ID}`,
      headers: { Authorization: `Bearer ${viewerToken()}` },
    });
    expect(res.statusCode).toBe(403);
  });

  it('204 with owner token', async () => {
    mockService.deleteDonation.mockResolvedValueOnce(undefined);

    const res = await app.inject({
      method: 'DELETE',
      url: `/api/donations/${DONATION_ID}`,
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(204);
  });
});
