/**
 * Onboarding Routes Integration Tests
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';
import { NotFoundError, ValidationError } from '../../src/infrastructure/errors/index.js';

vi.mock('../../src/modules/onboarding/service.js', () => ({
  onboardingService: {
    getStatus: vi.fn(),
    bootstrapOnboarding: vi.fn(),
    saveOrgProfile: vi.fn(),
    saveNonprofitDetails: vi.fn(),
    saveAddress: vi.fn(),
    saveLeadership: vi.fn(),
    submitForVerification: vi.fn(),
    getVerification: vi.fn(),
    getVerificationQueue: vi.fn(),
    reviewVerification: vi.fn(),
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

import { onboardingService } from '../../src/modules/onboarding/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = onboardingService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';

const allStepsStatus = {
  organizationId: ORG_ID,
  verificationStatus: 'not_started',
  steps: { orgProfile: true, nonprofitDetails: true, address: true, leadership: true },
  onboardingCompleted: false,
};

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });

// ---------------------------------------------------------------------------
// Status
// ---------------------------------------------------------------------------
describe('GET /api/onboarding/status', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/onboarding/status' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns onboarding status', async () => {
    mockService.getStatus.mockResolvedValueOnce(allStepsStatus);

    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/status',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.verificationStatus).toBe('not_started');
  });
});

// ---------------------------------------------------------------------------
// Steps
// ---------------------------------------------------------------------------
describe('PUT /api/onboarding/steps/profile', () => {
  it('200 saves profile step', async () => {
    mockService.saveOrgProfile.mockResolvedValueOnce(allStepsStatus);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/profile',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'My Org',
        mission: 'Help people',
        website: 'https://example.org',
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('PUT /api/onboarding/steps/nonprofit', () => {
  it('200 saves nonprofit details', async () => {
    mockService.saveNonprofitDetails.mockResolvedValueOnce(allStepsStatus);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/nonprofit',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        einNumber: '12-3456789',
        nonprofitType: '501c3',
        missionStatement:
          'We help under-resourced communities by providing food, shelter, and job training to those in need.',
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('PUT /api/onboarding/steps/address', () => {
  it('200 saves address', async () => {
    mockService.saveAddress.mockResolvedValueOnce(allStepsStatus);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/address',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        addressLine1: '123 Main St',
        city: 'Springfield',
        state: 'IL',
        postalCode: '62701',
        country: 'US',
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('PUT /api/onboarding/steps/leadership', () => {
  it('200 saves leadership', async () => {
    mockService.saveLeadership.mockResolvedValueOnce(allStepsStatus);

    const res = await app.inject({
      method: 'PUT',
      url: '/api/onboarding/steps/leadership',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Executive Director',
        firstName: 'Alice',
        lastName: 'Smith',
        email: 'alice@org.org',
        isAuthorizedSigner: true,
      }),
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Submission
// ---------------------------------------------------------------------------
describe('POST /api/onboarding/submit', () => {
  it('200 submits for verification when all steps complete', async () => {
    mockService.submitForVerification.mockResolvedValueOnce({
      ...allStepsStatus,
      verificationStatus: 'pending',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        termsAccepted: true,
        privacyAccepted: true,
        attestOrganizationLegitimate: true,
      }),
    });

    expect(res.statusCode).toBe(201);
    expect(res.json().data.verificationStatus).toBe('pending');
  });

  it('400/422 when steps incomplete', async () => {
    mockService.submitForVerification.mockRejectedValueOnce(
      new ValidationError('Missing steps', [])
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/onboarding/submit',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect([400, 422]).toContain(res.statusCode);
  });
});

// ---------------------------------------------------------------------------
// Verification status
// ---------------------------------------------------------------------------
describe('GET /api/onboarding/verification', () => {
  it('200 returns verification record', async () => {
    mockService.getVerification.mockResolvedValueOnce({
      organizationId: ORG_ID,
      status: 'pending',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/verification',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('404 when no verification record', async () => {
    mockService.getVerification.mockRejectedValueOnce(
      new NotFoundError('Verification not found', 'VERIFICATION_NOT_FOUND')
    );

    const res = await app.inject({
      method: 'GET',
      url: '/api/onboarding/verification',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(404);
  });
});
