/**
 * Offline Payments Routes Integration Tests (Mocked)
 */

import { describe, it, expect, vi, beforeAll, afterAll, beforeEach } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken, createExpiredToken } from '../helpers/auth.helper.js';

vi.mock('../../src/modules/offline-payments/service.js', () => ({
  offlinePaymentService: {
    recordManualDonation: vi.fn(),
    listPendingReports: vi.fn(),
    getPendingCount: vi.fn(),
    getReport: vi.fn(),
    reviewReport: vi.fn(),
    getOrgPaymentMethods: vi.fn(),
    upsertPaymentMethodConfigs: vi.fn(),
    getPublicPaymentMethods: vi.fn(),
    createPublicOfflineReport: vi.fn(),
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

vi.mock('../../src/infrastructure/auth/blocklist.js', () => ({
  initBlocklist: vi.fn(),
  blockToken: vi.fn(),
  revokeAllUserTokens: vi.fn(),
  isTokenBlocked: vi.fn().mockResolvedValue(false),
  isUserTokenRevoked: vi.fn().mockResolvedValue(false),
}));

import { offlinePaymentService } from '../../src/modules/offline-payments/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const svc = offlinePaymentService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';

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

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });

// =============================================================================
// POST /api/donations/manual
// =============================================================================

describe('POST /api/donations/manual', () => {
  const validBody = {
    donorName: 'Jane Smith',
    amount: 100,
    date: '2026-01-15',
    paymentMethod: 'check',
  };

  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      payload: validBody,
    });
    expect(res.statusCode).toBe(401);
  });

  it('401 with expired token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      headers: { Authorization: `Bearer ${createExpiredToken()}` },
      payload: validBody,
    });
    expect(res.statusCode).toBe(401);
  });

  it('422 with missing required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { donorName: 'Jane' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid payment method', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { ...validBody, paymentMethod: 'bitcoin' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('201 records manual donation', async () => {
    const mockDonation = { id: 'donation-1', amount: 100 };
    svc.recordManualDonation.mockResolvedValueOnce(mockDonation);

    const res = await app.inject({
      method: 'POST',
      url: '/api/donations/manual',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: validBody,
    });

    expect(res.statusCode).toBe(201);
    expect(res.headers.location).toBe('/api/donations/donation-1');
    expect(svc.recordManualDonation).toHaveBeenCalledWith(ORG_ID, expect.any(Object), 'user-1');
  });
});

// =============================================================================
// GET /api/donations/pending-review
// =============================================================================

describe('GET /api/donations/pending-review', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/donations/pending-review' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns paginated reports', async () => {
    svc.listPendingReports.mockResolvedValueOnce({
      data: [{ id: 'report-1', donorName: 'Test' }],
      total: 1,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.data).toHaveLength(1);
    expect(body.meta.total).toBe(1);
  });

  it('200 with status filter', async () => {
    svc.listPendingReports.mockResolvedValueOnce({ data: [], total: 0 });

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review?status=confirmed',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(svc.listPendingReports).toHaveBeenCalledWith(ORG_ID, 1, 20, 'confirmed');
  });
});

// =============================================================================
// GET /api/donations/pending-review/count
// =============================================================================

describe('GET /api/donations/pending-review/count', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/donations/pending-review/count' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns count', async () => {
    svc.getPendingCount.mockResolvedValueOnce(5);

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review/count',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.count).toBe(5);
  });
});

// =============================================================================
// GET /api/donations/pending-review/:id
// =============================================================================

describe('GET /api/donations/pending-review/:id', () => {
  it('404 for unknown report', async () => {
    const { NotFoundError } = await import('../../src/infrastructure/errors/index.js');
    svc.getReport.mockRejectedValueOnce(new NotFoundError('Report not found'));

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review/unknown-id',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });

  it('200 returns report', async () => {
    const mockReport = { id: 'r-1', donorName: 'Jane', amountCents: 5000 };
    svc.getReport.mockResolvedValueOnce(mockReport);

    const res = await app.inject({
      method: 'GET',
      url: '/api/donations/pending-review/r-1',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.id).toBe('r-1');
  });
});

// =============================================================================
// PATCH /api/donations/pending-review/:id/review
// =============================================================================

describe('PATCH /api/donations/pending-review/:id/review', () => {
  it('422 with invalid action', async () => {
    const res = await app.inject({
      method: 'PATCH',
      url: '/api/donations/pending-review/r-1/review',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { action: 'invalid' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('200 confirm', async () => {
    const updated = { id: 'r-1', reviewStatus: 'confirmed' };
    svc.reviewReport.mockResolvedValueOnce(updated);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/donations/pending-review/r-1/review',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { action: 'confirm', notes: 'Verified via bank statement' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.reviewStatus).toBe('confirmed');
    expect(svc.reviewReport).toHaveBeenCalledWith(
      ORG_ID,
      'r-1',
      { action: 'confirm', notes: 'Verified via bank statement' },
      'user-1'
    );
  });

  it('200 reject', async () => {
    const updated = { id: 'r-1', reviewStatus: 'rejected' };
    svc.reviewReport.mockResolvedValueOnce(updated);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/donations/pending-review/r-1/review',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { action: 'reject', notes: 'Could not verify' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.reviewStatus).toBe('rejected');
  });
});

// =============================================================================
// GET /api/organizations/payment-methods
// =============================================================================

describe('GET /api/organizations/payment-methods', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/organizations/payment-methods' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns methods', async () => {
    const methods = [
      { id: 'pm-1', method: 'check', enabled: true },
      { id: 'pm-2', method: 'zelle', enabled: false },
    ];
    svc.getOrgPaymentMethods.mockResolvedValueOnce(methods);

    const res = await app.inject({
      method: 'GET',
      url: '/api/organizations/payment-methods',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(2);
  });
});

// =============================================================================
// PUT /api/organizations/payment-methods
// =============================================================================

describe('PUT /api/organizations/payment-methods', () => {
  it('422 with empty configs', async () => {
    const res = await app.inject({
      method: 'PUT',
      url: '/api/organizations/payment-methods',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { configs: [] },
    });
    expect(res.statusCode).toBe(422);
  });

  it('200 upserts configs', async () => {
    const configs = [{ method: 'zelle', enabled: true, accountIdentifier: 'pay@org.com' }];
    const result = [{ id: 'pm-1', method: 'zelle', enabled: true }];
    svc.upsertPaymentMethodConfigs.mockResolvedValueOnce(result);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/organizations/payment-methods',
      headers: { Authorization: `Bearer ${ownerToken()}` },
      payload: { configs },
    });

    expect(res.statusCode).toBe(200);
    expect(svc.upsertPaymentMethodConfigs).toHaveBeenCalledWith(ORG_ID, configs);
  });
});

// =============================================================================
// GET /public/campaigns/:slug/payment-methods
// =============================================================================

describe('GET /public/campaigns/:slug/payment-methods', () => {
  it('200 returns public methods (no auth required)', async () => {
    const methods = [{ method: 'check', displayName: 'Check', instructions: 'Mail to...' }];
    svc.getPublicPaymentMethods.mockResolvedValueOnce(methods);

    const res = await app.inject({
      method: 'GET',
      url: '/public/campaigns/test-org/spring-2026/payment-methods',
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data).toHaveLength(1);
    expect(svc.getPublicPaymentMethods).toHaveBeenCalledWith('test-org', 'spring-2026');
  });
});

// =============================================================================
// POST /public/campaigns/:slug/offline-report
// =============================================================================

describe('POST /public/campaigns/:slug/offline-report', () => {
  const validReport = {
    donorName: 'John Doe',
    donorEmail: 'john@example.com',
    paymentMethod: 'zelle',
    amountCents: 5000,
  };

  it('422 with missing required fields', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/public/campaigns/test-org/spring-2026/offline-report',
      payload: { donorName: 'John' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('422 with invalid payment method', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/public/campaigns/test-org/spring-2026/offline-report',
      payload: { ...validReport, paymentMethod: 'stripe_card' },
    });
    expect(res.statusCode).toBe(422);
  });

  it('201 creates self-report', async () => {
    const mockReport = { id: 'rpt-1', donorName: 'John Doe', amountCents: 5000 };
    svc.createPublicOfflineReport.mockResolvedValueOnce(mockReport);

    const res = await app.inject({
      method: 'POST',
      url: '/public/campaigns/test-org/spring-2026/offline-report',
      payload: validReport,
    });

    expect(res.statusCode).toBe(201);
    expect(svc.createPublicOfflineReport).toHaveBeenCalledWith(
      'test-org',
      'spring-2026',
      expect.any(Object)
    );
  });
});
