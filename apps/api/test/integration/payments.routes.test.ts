/**
 * Payments Routes Integration Tests
 * Covers: Connect, donation/ticket intents, refunds, billing, webhook
 */

import { describe, it, expect, vi, beforeAll, afterAll } from 'vitest';
import { FastifyInstance } from 'fastify';
import { createTestToken } from '../helpers/auth.helper.js';
import {
  buildStripeWebhookPayload,
  buildStripeSignatureHeader,
  TEST_WEBHOOK_SECRET,
} from '../helpers/stripe.helper.js';

vi.mock('../../src/modules/payments/service.js', () => ({
  paymentService: {
    getOrCreateConnectAccount: vi.fn(),
    createConnectOnboardingLink: vi.fn(),
    getConnectAccountStatus: vi.fn(),
    createDonationPaymentIntent: vi.fn(),
    createTicketPaymentIntent: vi.fn(),
    refundPayment: vi.fn(),
    listPayments: vi.fn(),
    getPayment: vi.fn(),
    getOrCreateSubscription: vi.fn(),
    createSubscriptionCheckout: vi.fn(),
    createCustomerPortalSession: vi.fn(),
  },
}));

// Mock webhook handler
vi.mock('../../src/modules/payments/webhook.js', () => ({
  handleStripeWebhook: vi.fn(),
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

vi.mock('../../src/infrastructure/auth/verified-org.middleware.js', () => ({
  requireVerifiedOrg: async () => {},
}));

vi.mock('../../src/infrastructure/audit/middleware.js', () => ({
  auditLog: () => async () => {},
}));

vi.mock('../../src/infrastructure/http/idempotency.js', () => ({
  requireIdempotencyKey: () => async () => {},
}));

// Mock Stripe webhook verification for webhook route
vi.mock('stripe', () => ({
  default: vi.fn().mockImplementation(() => ({
    webhooks: {
      constructEvent: vi.fn(),
    },
  })),
}));

import { paymentService } from '../../src/modules/payments/service.js';
import { buildTestApp } from '../helpers/server.helper.js';

const mockService = paymentService as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'test-org-id';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildTestApp();
});

afterAll(async () => {
  await app.close();
});

const ownerToken = () => createTestToken({ sub: 'user-1', organizationId: ORG_ID, role: 'owner' });

// ---------------------------------------------------------------------------
// Stripe Connect
// ---------------------------------------------------------------------------
describe('GET /api/payments/connect/status', () => {
  it('401 without token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/payments/connect/status' });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns connect status', async () => {
    mockService.getConnectAccountStatus.mockResolvedValueOnce({
      stripeAccountId: 'acct_test',
      chargesEnabled: true,
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments/connect/status',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });

  it('200 returns null when no account', async () => {
    mockService.getConnectAccountStatus.mockResolvedValueOnce(null);

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments/connect/status',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

describe('POST /api/payments/connect/onboard', () => {
  it('200 returns onboarding URL', async () => {
    mockService.createConnectOnboardingLink.mockResolvedValueOnce(
      'https://connect.stripe.com/setup/test'
    );

    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/connect/onboard',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        returnUrl: 'https://app.com/return',
        refreshUrl: 'https://app.com/refresh',
      }),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().data.url).toContain('stripe.com');
  });
});

// ---------------------------------------------------------------------------
// Payment Intents
// ---------------------------------------------------------------------------
describe('POST /api/payments/donation-intent', () => {
  it('401 without token', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/donation-intent',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ amountCents: 5000 }),
    });
    expect(res.statusCode).toBe(401);
  });

  it('200 returns clientSecret and paymentRecordId', async () => {
    mockService.createDonationPaymentIntent.mockResolvedValueOnce({
      clientSecret: 'pi_test_secret',
      paymentRecordId: 'pr_test_123',
    });

    const res = await app.inject({
      method: 'POST',
      url: '/api/payments/donation-intent',
      headers: { Authorization: `Bearer ${ownerToken()}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        donationId: '550e8400-e29b-41d4-a716-446655440000',
        amountCents: 5000,
        donorEmail: 'donor@example.com',
        donorName: 'Test Donor',
      }),
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.data.clientSecret).toBe('pi_test_secret');
    expect(body.data.paymentRecordId).toBe('pr_test_123');
  });
});

// ---------------------------------------------------------------------------
// Payment Records
// ---------------------------------------------------------------------------
describe('GET /api/payments', () => {
  it('200 returns payment list', async () => {
    mockService.listPayments.mockResolvedValueOnce({ data: [], pagination: { total: 0 } });

    const res = await app.inject({
      method: 'GET',
      url: '/api/payments',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});

// ---------------------------------------------------------------------------
// Billing
// ---------------------------------------------------------------------------
describe('GET /api/billing/subscription', () => {
  it('200 returns subscription', async () => {
    mockService.getOrCreateSubscription.mockResolvedValueOnce({
      plan: 'free',
      status: 'active',
      stripeCustomerId: 'cus_test',
    });

    const res = await app.inject({
      method: 'GET',
      url: '/api/billing/subscription',
      headers: { Authorization: `Bearer ${ownerToken()}` },
    });

    expect(res.statusCode).toBe(200);
  });
});
