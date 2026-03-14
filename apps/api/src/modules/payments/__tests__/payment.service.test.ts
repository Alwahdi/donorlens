import { describe, it, expect, vi, beforeEach } from 'vitest';
import { PLATFORM_FEE_PERCENT } from '../types.js';

vi.mock('../../../infrastructure/stripe/client.js', () => ({
  stripe: {
    accounts: {
      create: vi.fn(),
      retrieve: vi.fn(),
    },
    accountLinks: {
      create: vi.fn(),
    },
    paymentIntents: {
      create: vi.fn(),
    },
    refunds: {
      create: vi.fn(),
    },
    customers: {
      create: vi.fn(),
    },
    checkout: {
      sessions: { create: vi.fn() },
    },
    billingPortal: {
      sessions: { create: vi.fn() },
    },
  },
}));

vi.mock('../repository.js', () => ({
  stripeAccountRepository: {
    findByOrg: vi.fn(),
    upsert: vi.fn(),
    updateCapabilities: vi.fn(),
  },
  paymentRepository: {
    create: vi.fn(),
    findById: vi.fn(),
    listByOrg: vi.fn(),
    markRefunded: vi.fn(),
  },
  subscriptionRepository: {
    findByOrg: vi.fn(),
    upsert: vi.fn(),
  },
}));

vi.mock('../../campaigns/repositories/campaign.repository.js', () => ({
  campaignRepository: {
    findBySlugForPayment: vi.fn(),
  },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => ({
  db: {},
  withTransaction: vi.fn(async (fn: any) =>
    fn({
      updateTable: vi.fn(() => ({
        set: vi.fn(() => ({
          where: vi.fn(function (this: any) {
            return { where: this.where ?? vi.fn(() => ({ execute: vi.fn() })), execute: vi.fn() };
          }),
        })),
      })),
    })
  ),
}));

import { stripe } from '../../../infrastructure/stripe/client.js';
import {
  stripeAccountRepository,
  paymentRepository,
  subscriptionRepository,
} from '../repository.js';
import { campaignRepository } from '../../campaigns/repositories/campaign.repository.js';

const mockStripe = stripe as Record<string, any>;
const mockStripeAccounts = stripeAccountRepository as unknown as Record<
  string,
  ReturnType<typeof vi.fn>
>;
const mockPayments = paymentRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockSubs = subscriptionRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;
const mockCampaigns = campaignRepository as unknown as Record<string, ReturnType<typeof vi.fn>>;

const ORG_ID = 'org-test-123';
const STRIPE_ACCOUNT_ID = 'acct_test123';

const mockStripeAccount = {
  id: 'sa-record-1',
  organizationId: ORG_ID,
  stripeAccountId: STRIPE_ACCOUNT_ID,
  chargesEnabled: true,
  payoutsEnabled: true,
  detailsSubmitted: true,
  onboardingComplete: true,
};

describe('paymentService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ---------------------------------------------------------------------------
  // Stripe Connect
  // ---------------------------------------------------------------------------
  describe('getOrCreateConnectAccount', () => {
    it('returns existing account without creating new one', async () => {
      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);

      const { paymentService } = await import('../service.js');
      const result = await paymentService.getOrCreateConnectAccount(ORG_ID);

      expect(result).toEqual(mockStripeAccount);
      expect(mockStripe.accounts.create).not.toHaveBeenCalled();
    });

    it('creates and persists new Stripe Express account', async () => {
      mockStripeAccounts.findByOrg.mockResolvedValueOnce(null);
      mockStripe.accounts.create.mockResolvedValueOnce({
        id: STRIPE_ACCOUNT_ID,
        charges_enabled: false,
        payouts_enabled: false,
        details_submitted: false,
      });
      mockStripeAccounts.upsert.mockResolvedValueOnce(mockStripeAccount);

      const { paymentService } = await import('../service.js');
      await paymentService.getOrCreateConnectAccount(ORG_ID);

      expect(mockStripe.accounts.create).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'express', metadata: { organizationId: ORG_ID } })
      );
      expect(mockStripeAccounts.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ organizationId: ORG_ID, stripeAccountId: STRIPE_ACCOUNT_ID })
      );
    });
  });

  describe('createConnectOnboardingLink', () => {
    it('creates account link and returns URL', async () => {
      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);
      mockStripe.accountLinks.create.mockResolvedValueOnce({
        url: 'https://connect.stripe.com/setup/xxx',
      });

      const { paymentService } = await import('../service.js');
      const url = await paymentService.createConnectOnboardingLink(
        ORG_ID,
        'https://app.com/return',
        'https://app.com/refresh'
      );

      expect(url).toBe('https://connect.stripe.com/setup/xxx');
      expect(mockStripe.accountLinks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          account: STRIPE_ACCOUNT_ID,
          type: 'account_onboarding',
        })
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Donation Intent & Platform Fee
  // ---------------------------------------------------------------------------
  describe('createDonationPaymentIntent', () => {
    it('applies 2.9% platform fee to amount', async () => {
      const amountCents = 10000;
      const expectedFee = Math.round(amountCents * PLATFORM_FEE_PERCENT);

      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);
      mockStripe.paymentIntents.create.mockResolvedValueOnce({
        id: 'pi_test',
        client_secret: 'pi_test_secret',
      });
      mockPayments.create.mockResolvedValueOnce({ id: 'pr_test' });

      const { paymentService } = await import('../service.js');
      await paymentService.createDonationPaymentIntent({
        organizationId: ORG_ID,
        donationId: 'don-123',
        amountCents,
        donorEmail: 'donor@example.com',
        donorName: 'Test Donor',
      });

      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({ application_fee_amount: expectedFee }),
        { stripeAccount: STRIPE_ACCOUNT_ID }
      );
    });

    it('throws when org has no charges-enabled Stripe account', async () => {
      mockStripeAccounts.findByOrg.mockResolvedValueOnce({
        ...mockStripeAccount,
        chargesEnabled: false,
      });

      const { paymentService } = await import('../service.js');
      await expect(
        paymentService.createDonationPaymentIntent({
          organizationId: ORG_ID,
          donationId: 'don-123',
          amountCents: 5000,
          donorEmail: 'donor@example.com',
        })
      ).rejects.toMatchObject({ statusCode: 403 });
    });

    it('returns clientSecret and paymentRecordId', async () => {
      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);
      mockStripe.paymentIntents.create.mockResolvedValueOnce({
        id: 'pi_test',
        client_secret: 'pi_test_secret_123',
      });
      mockPayments.create.mockResolvedValueOnce({ id: 'pr_record_abc' });

      const { paymentService } = await import('../service.js');
      const result = await paymentService.createDonationPaymentIntent({
        organizationId: ORG_ID,
        donationId: 'don-123',
        amountCents: 5000,
        donorEmail: 'donor@example.com',
      });

      expect(result.clientSecret).toBe('pi_test_secret_123');
      expect(result.paymentRecordId).toBe('pr_record_abc');
    });
  });

  // ---------------------------------------------------------------------------
  // Ticket Intent
  // ---------------------------------------------------------------------------
  describe('createTicketPaymentIntent', () => {
    it('applies 2.9% platform fee', async () => {
      const amountCents = 20000;
      const expectedFee = Math.round(amountCents * PLATFORM_FEE_PERCENT);

      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);
      mockStripe.paymentIntents.create.mockResolvedValueOnce({
        id: 'pi_ticket',
        client_secret: 'pi_ticket_secret',
      });
      mockPayments.create.mockResolvedValueOnce({ id: 'pr_ticket' });

      const { paymentService } = await import('../service.js');
      await paymentService.createTicketPaymentIntent({
        organizationId: ORG_ID,
        attendeeId: 'att-123',
        eventId: 'evt-123',
        ticketId: 'tkt-123',
        amountCents,
        buyerEmail: 'buyer@example.com',
        buyerName: 'Test Buyer',
      });

      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({ application_fee_amount: expectedFee }),
        { stripeAccount: STRIPE_ACCOUNT_ID }
      );
    });
  });

  // ---------------------------------------------------------------------------
  // Refunds
  // ---------------------------------------------------------------------------
  describe('refundPayment', () => {
    const mockRecord = {
      id: 'pr_test',
      organizationId: ORG_ID,
      stripePaymentIntentId: 'pi_test',
      amountCents: 10000,
      status: 'succeeded',
    };

    it('creates refund and marks record as refunded', async () => {
      mockPayments.findById
        .mockResolvedValueOnce(mockRecord)
        .mockResolvedValueOnce({ ...mockRecord, status: 'refunded' });
      mockStripeAccounts.findByOrg.mockResolvedValueOnce(mockStripeAccount);
      mockStripe.refunds.create.mockResolvedValueOnce({ id: 're_test' });
      mockPayments.markRefunded.mockResolvedValueOnce(undefined);

      const { paymentService } = await import('../service.js');
      await paymentService.refundPayment({ paymentRecordId: 'pr_test', organizationId: ORG_ID });

      expect(mockStripe.refunds.create).toHaveBeenCalledWith(
        expect.objectContaining({ payment_intent: 'pi_test' }),
        expect.anything()
      );
    });

    it('throws for non-succeeded payment', async () => {
      mockPayments.findById.mockResolvedValueOnce({ ...mockRecord, status: 'pending' });

      const { paymentService } = await import('../service.js');
      await expect(
        paymentService.refundPayment({ paymentRecordId: 'pr_test', organizationId: ORG_ID })
      ).rejects.toMatchObject({ statusCode: 400 });
    });
  });

  // ---------------------------------------------------------------------------
  // Subscriptions
  // ---------------------------------------------------------------------------
  describe('getOrCreateSubscription', () => {
    it('returns existing subscription without creating customer', async () => {
      const existing = { id: 'sub-1', stripeCustomerId: 'cus_test', plan: 'starter' };
      mockSubs.findByOrg.mockResolvedValueOnce(existing);

      const { paymentService } = await import('../service.js');
      const result = await paymentService.getOrCreateSubscription(ORG_ID, 'org@test.com');

      expect(result).toEqual(existing);
      expect(mockStripe.customers.create).not.toHaveBeenCalled();
    });

    it('creates Stripe customer for new org', async () => {
      mockSubs.findByOrg.mockResolvedValueOnce(null);
      mockStripe.customers.create.mockResolvedValueOnce({ id: 'cus_new' });
      mockSubs.upsert.mockResolvedValueOnce({ stripeCustomerId: 'cus_new', plan: 'free' });

      const { paymentService } = await import('../service.js');
      await paymentService.getOrCreateSubscription(ORG_ID, 'org@test.com');

      expect(mockStripe.customers.create).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'org@test.com', metadata: { organizationId: ORG_ID } })
      );
    });
  });
});
