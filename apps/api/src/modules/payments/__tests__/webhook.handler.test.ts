import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../infrastructure/stripe/client.js', () => ({
  stripe: {
    webhooks: { constructEvent: vi.fn() },
    subscriptions: { retrieve: vi.fn() },
  },
}));

vi.mock('../../../infrastructure/env.js', () => ({
  env: { STRIPE_WEBHOOK_SECRET: 'whsec_test' },
}));

vi.mock('../repository.js', () => ({
  paymentRepository: { updateStatus: vi.fn(), create: vi.fn() },
  stripeAccountRepository: { updateCapabilities: vi.fn(), findByStripeId: vi.fn() },
  subscriptionRepository: { upsert: vi.fn() },
  webhookEventRepository: { isProcessed: vi.fn(), record: vi.fn(), markFailed: vi.fn() },
}));

vi.mock('../../events/repositories/event-attendee.repository.js', () => ({
  eventAttendeeRepository: { findById: vi.fn() },
}));

vi.mock('../../../infrastructure/database/kysely.js', () => {
  const chainable: any = {};
  [
    'selectFrom',
    'leftJoin',
    'select',
    'selectAll',
    'where',
    'set',
    'execute',
    'executeTakeFirst',
    'executeTakeFirstOrThrow',
    'insertInto',
    'values',
    'returningAll',
    'updateTable',
    'groupBy',
    'orderBy',
    'limit',
  ].forEach((m) => {
    chainable[m] = vi.fn().mockReturnValue(chainable);
  });
  chainable.execute.mockResolvedValue([]);
  chainable.executeTakeFirst.mockResolvedValue(null);
  chainable.executeTakeFirstOrThrow.mockResolvedValue({ id: 'new-record' });
  return { db: chainable };
});

vi.mock('../../../infrastructure/email/index.js', () => ({
  emailService: { send: vi.fn() },
}));

vi.mock('../../../infrastructure/jobs/queues.js', () => ({
  queues: { emails: { add: vi.fn() } },
}));

vi.mock('../../../infrastructure/observability/index.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { stripe } from '../../../infrastructure/stripe/client.js';
import {
  paymentRepository,
  stripeAccountRepository,
  subscriptionRepository,
  webhookEventRepository,
} from '../repository.js';
import { handleStripeWebhook } from '../webhook.js';

const mockStripe = stripe as any;
const mockPayments = paymentRepository as any;
const mockStripeAccounts = stripeAccountRepository as any;
const mockSubs = subscriptionRepository as any;
const mockWebhookEvents = webhookEventRepository as any;

function createMockRequest(options: { signature?: string; rawBody?: Buffer }) {
  return {
    headers: {
      'stripe-signature': options.signature,
    },
    rawBody: options.rawBody ?? Buffer.from('{}'),
  } as any;
}

function createMockReply() {
  const reply: any = {
    status: vi.fn().mockReturnThis(),
    send: vi.fn().mockReturnThis(),
  };
  return reply;
}

function makeStripeEvent(type: string, data: Record<string, any> = {}, id = 'evt_test_123') {
  return {
    id,
    type,
    livemode: false,
    data: { object: data },
  };
}

describe('handleStripeWebhook', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 400 when stripe-signature header is missing', async () => {
    const req = createMockRequest({ signature: undefined });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(reply.status).toHaveBeenCalledWith(400);
    expect(reply.send).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Missing stripe-signature header' })
    );
  });

  it('returns 400 when constructEvent throws', async () => {
    mockStripe.webhooks.constructEvent.mockImplementation(() => {
      throw new Error('Invalid signature');
    });

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(reply.status).toHaveBeenCalledWith(400);
    expect(reply.send).toHaveBeenCalledWith(
      expect.objectContaining({ error: 'Webhook signature verification failed' })
    );
  });

  it('returns 200 with duplicate flag when event already processed', async () => {
    const event = makeStripeEvent('payment_intent.succeeded', { id: 'pi_test' });
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(true);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(reply.status).toHaveBeenCalledWith(200);
    expect(reply.send).toHaveBeenCalledWith({ received: true, duplicate: true });
  });

  it('records event before dispatching handler', async () => {
    const event = makeStripeEvent('checkout.session.completed', { id: 'cs_test' });
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockWebhookEvents.record).toHaveBeenCalledWith(
      expect.objectContaining({
        stripeEventId: event.id,
        eventType: event.type,
        livemode: false,
      })
    );
    expect(mockWebhookEvents.record).toHaveBeenCalledBefore(reply.send);
  });

  it('updates status to succeeded on payment_intent.succeeded', async () => {
    const intent = { id: 'pi_success', latest_charge: 'ch_test', metadata: {} };
    const event = makeStripeEvent('payment_intent.succeeded', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockPayments.updateStatus).toHaveBeenCalledWith('pi_success', 'succeeded', {
      stripeChargeId: 'ch_test',
    });
    expect(reply.status).toHaveBeenCalledWith(200);
  });

  it('updates status to failed on payment_intent.payment_failed', async () => {
    const intent = {
      id: 'pi_failed',
      last_payment_error: { code: 'card_declined', message: 'Card was declined' },
    };
    const event = makeStripeEvent('payment_intent.payment_failed', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockPayments.updateStatus).toHaveBeenCalledWith('pi_failed', 'failed', {
      failureCode: 'card_declined',
      failureMessage: 'Card was declined',
    });
  });

  it('uses "unknown" failure code when last_payment_error is null', async () => {
    const intent = { id: 'pi_fail_no_err', last_payment_error: null };
    const event = makeStripeEvent('payment_intent.payment_failed', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockPayments.updateStatus).toHaveBeenCalledWith('pi_fail_no_err', 'failed', {
      failureCode: 'unknown',
      failureMessage: 'Payment failed',
    });
  });

  it('updates status to processing on payment_intent.processing', async () => {
    const intent = { id: 'pi_processing' };
    const event = makeStripeEvent('payment_intent.processing', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockPayments.updateStatus).toHaveBeenCalledWith('pi_processing', 'processing');
  });

  it('updates capabilities on account.updated', async () => {
    const account = {
      id: 'acct_test',
      charges_enabled: true,
      payouts_enabled: true,
      details_submitted: true,
    };
    const event = makeStripeEvent('account.updated', account);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);
    mockStripeAccounts.findByStripeId.mockResolvedValue({ onboardingComplete: false });

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockStripeAccounts.findByStripeId).toHaveBeenCalledWith('acct_test');
    expect(mockStripeAccounts.updateCapabilities).toHaveBeenCalledWith('acct_test', {
      chargesEnabled: true,
      payoutsEnabled: true,
      detailsSubmitted: true,
      onboardingComplete: true,
    });
  });

  it('upserts subscription on customer.subscription.created', async () => {
    const sub = {
      id: 'sub_test',
      customer: 'cus_test',
      status: 'active',
      metadata: { organizationId: 'org-123', plan: 'starter' },
      current_period_start: 1700000000,
      current_period_end: 1702592000,
      cancel_at_period_end: false,
      canceled_at: null,
    };
    const event = makeStripeEvent('customer.subscription.created', sub);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockSubs.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-123',
        stripeCustomerId: 'cus_test',
        stripeSubscriptionId: 'sub_test',
        plan: 'starter',
        status: 'active',
      })
    );
  });

  it('upserts subscription on customer.subscription.updated', async () => {
    const sub = {
      id: 'sub_upd',
      customer: 'cus_test',
      status: 'past_due',
      metadata: { organizationId: 'org-123', plan: 'pro' },
      current_period_start: 1700000000,
      current_period_end: 1702592000,
      cancel_at_period_end: true,
      canceled_at: null,
    };
    const event = makeStripeEvent('customer.subscription.updated', sub);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockSubs.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        plan: 'pro',
        status: 'past_due',
        cancelAtPeriodEnd: true,
      })
    );
  });

  it('skips subscription upsert when metadata has no organizationId', async () => {
    const sub = {
      id: 'sub_no_org',
      customer: 'cus_test',
      status: 'active',
      metadata: {},
    };
    const event = makeStripeEvent('customer.subscription.created', sub);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockSubs.upsert).not.toHaveBeenCalled();
  });

  it('upserts with canceled status on customer.subscription.deleted', async () => {
    const sub = {
      id: 'sub_deleted',
      customer: 'cus_test',
      status: 'canceled',
      metadata: { organizationId: 'org-123', plan: 'starter' },
    };
    const event = makeStripeEvent('customer.subscription.deleted', sub);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockSubs.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: 'org-123',
        plan: 'free',
        status: 'canceled',
      })
    );
  });

  it('returns 200 even when handler throws', async () => {
    const intent = { id: 'pi_throw', latest_charge: null, metadata: {} };
    const event = makeStripeEvent('payment_intent.succeeded', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);
    mockPayments.updateStatus.mockRejectedValue(new Error('DB down'));

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(reply.status).toHaveBeenCalledWith(200);
    expect(reply.send).toHaveBeenCalledWith({ received: true });
  });

  it('returns 200 for unhandled event types', async () => {
    const event = makeStripeEvent('some.unknown.event', { id: 'obj_test' });
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(reply.status).toHaveBeenCalledWith(200);
    expect(reply.send).toHaveBeenCalledWith({ received: true });
    expect(mockPayments.updateStatus).not.toHaveBeenCalled();
    expect(mockStripeAccounts.updateCapabilities).not.toHaveBeenCalled();
    expect(mockSubs.upsert).not.toHaveBeenCalled();
  });

  it('handles payment_intent.succeeded with donation receipt metadata', async () => {
    const intent = {
      id: 'pi_donation',
      latest_charge: 'ch_don',
      metadata: {
        referenceType: 'donation',
        donationId: 'don-abc',
        organizationId: 'org-xyz',
      },
    };
    const event = makeStripeEvent('payment_intent.succeeded', intent);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    expect(mockPayments.updateStatus).toHaveBeenCalledWith('pi_donation', 'succeeded', {
      stripeChargeId: 'ch_don',
    });
    expect(reply.status).toHaveBeenCalledWith(200);
  });

  it('handles customer.subscription.deleted with recurring donation metadata', async () => {
    const sub = {
      id: 'sub_recurring',
      customer: 'cus_test',
      status: 'canceled',
      metadata: { organizationId: 'org-456', referenceType: 'donation' },
    };
    const event = makeStripeEvent('customer.subscription.deleted', sub);
    mockStripe.webhooks.constructEvent.mockReturnValue(event);
    mockWebhookEvents.isProcessed.mockResolvedValue(false);

    const req = createMockRequest({ signature: 'sig_test' });
    const reply = createMockReply();

    await handleStripeWebhook(req, reply);

    // Should not upsert subscription (no plan metadata)
    expect(mockSubs.upsert).not.toHaveBeenCalled();
    // Should return 200
    expect(reply.status).toHaveBeenCalledWith(200);
  });
});
