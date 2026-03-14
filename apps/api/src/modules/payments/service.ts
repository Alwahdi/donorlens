import { randomUUID } from 'crypto';
import { stripe } from '../../infrastructure/stripe/client.js';
import { env } from '../../infrastructure/env.js';
import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import {
  paymentRepository,
  stripeAccountRepository,
  subscriptionRepository,
  savedPaymentMethodRepository,
} from './repository.js';
import { campaignRepository } from '../campaigns/repositories/campaign.repository.js';
import { eventService } from '../events/service.js';
import { eventTicketRepository } from '../events/repositories/event-ticket.repository.js';
import type {
  CreateDonationPaymentIntentInput,
  CreateTicketPaymentIntentInput,
  RefundInput,
  StripeAccount,
  Subscription,
  PaymentRecord,
  SavedPaymentMethod,
} from './types.js';
import { PLATFORM_FEE_PERCENT } from './types.js';
import {
  forbidden,
  notFound,
  badRequest,
  conflict,
  externalServiceFailed,
} from '../../infrastructure/errors/index.js';
import Stripe from 'stripe';

// Plan → Stripe Price ID mapping (configure these in env or DB)
const PLAN_PRICE_IDS: Record<string, string> = {
  starter: process.env.STRIPE_PRICE_STARTER || '',
  growth: process.env.STRIPE_PRICE_GROWTH || '',
  enterprise: process.env.STRIPE_PRICE_ENTERPRISE || '',
};

export const paymentService = {
  // ── Stripe Connect Onboarding ──────────────────────────────────────────────

  async getOrCreateConnectAccount(organizationId: string): Promise<StripeAccount> {
    const existing = await stripeAccountRepository.findByOrg(organizationId);
    if (existing) return existing;

    try {
      const account = await stripe.accounts.create({
        type: 'express',
        capabilities: {
          card_payments: { requested: true },
          transfers: { requested: true },
        },
        metadata: { organizationId },
      });

      return stripeAccountRepository.upsert({
        organizationId,
        stripeAccountId: account.id,
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        onboardingComplete: false,
      });
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(
          err.message.includes('signed up for Connect')
            ? 'Stripe Connect is not enabled. Please activate Connect at https://dashboard.stripe.com/connect'
            : `Stripe error: ${err.message}`,
          'STRIPE_ERROR'
        );
      }
      throw err;
    }
  },

  async createConnectOnboardingLink(
    organizationId: string,
    returnUrl: string,
    refreshUrl: string
  ): Promise<string> {
    const account = await paymentService.getOrCreateConnectAccount(organizationId);

    try {
      const link = await stripe.accountLinks.create({
        account: account.stripeAccountId,
        refresh_url: refreshUrl,
        return_url: returnUrl,
        type: 'account_onboarding',
      });

      return link.url;
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(`Stripe error: ${err.message}`, 'STRIPE_ERROR');
      }
      throw err;
    }
  },

  async getConnectAccountStatus(organizationId: string): Promise<StripeAccount | null> {
    const account = await stripeAccountRepository.findByOrg(organizationId);
    if (!account) return null;

    // Refresh from Stripe to get latest status
    const stripeAccount = await stripe.accounts.retrieve(account.stripeAccountId);
    await stripeAccountRepository.updateCapabilities(account.stripeAccountId, {
      chargesEnabled: stripeAccount.charges_enabled,
      payoutsEnabled: stripeAccount.payouts_enabled,
      detailsSubmitted: stripeAccount.details_submitted,
      onboardingComplete: stripeAccount.details_submitted && stripeAccount.charges_enabled,
    });

    return stripeAccountRepository.findByOrg(organizationId);
  },

  // ── Donation Payment Intents ───────────────────────────────────────────────

  async createDonationPaymentIntent(
    input: CreateDonationPaymentIntentInput
  ): Promise<{ clientSecret: string; paymentRecordId: string; stripeAccountId: string }> {
    if (input.isRecurring && input.recurringFrequency) {
      return paymentService.createRecurringDonationSubscription(input);
    }

    const connectedAccount = await stripeAccountRepository.findByOrg(input.organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }

    const basePlatformFee = Math.round(input.amountCents * PLATFORM_FEE_PERCENT);
    const coverFees = input.coverFees ?? false;
    let chargeAmount = input.amountCents;
    let platformFeeCents = basePlatformFee;
    if (coverFees) {
      const stripeFeeRate = 0.029;
      const stripeFixedFee = 30;
      chargeAmount = Math.round(
        (input.amountCents + stripeFixedFee) / (1 - PLATFORM_FEE_PERCENT - stripeFeeRate)
      );
      platformFeeCents = Math.round(chargeAmount * PLATFORM_FEE_PERCENT);
    }

    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.create(
        {
          amount: chargeAmount,
          currency: 'usd',
          application_fee_amount: platformFeeCents,
          receipt_email: input.donorEmail,
          description: `Donation to organization`,
          ...(input.paymentMethodTypes?.length
            ? { payment_method_types: input.paymentMethodTypes }
            : {}),
          metadata: {
            organizationId: input.organizationId,
            donationId: input.donationId,
            referenceType: 'donation',
            ...(input.campaignId ? { campaignId: input.campaignId } : {}),
          },
        },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(`Stripe error: ${err.message}`, 'STRIPE_ERROR');
      }
      throw err;
    }

    const record = await paymentRepository.create({
      organizationId: input.organizationId,
      referenceType: 'donation',
      referenceId: input.donationId,
      stripePaymentIntentId: intent.id,
      stripeAccountId: connectedAccount.stripeAccountId,
      amountCents: chargeAmount,
      currency: 'usd',
      platformFeeCents,
      status: 'pending',
      metadata: {
        donorEmail: input.donorEmail,
        donorName: input.donorName,
        ...(coverFees ? { coverFees: true, originalAmountCents: input.amountCents } : {}),
      },
    });

    return {
      clientSecret: intent.client_secret!,
      paymentRecordId: record.id,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  async createRecurringDonationSubscription(
    input: CreateDonationPaymentIntentInput
  ): Promise<{ clientSecret: string; paymentRecordId: string; stripeAccountId: string }> {
    const connectedAccount = await stripeAccountRepository.findByOrg(input.organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }

    const frequency = input.recurringFrequency!;
    const interval: 'month' | 'year' = frequency === 'annually' ? 'year' : 'month';
    const intervalCount = frequency === 'quarterly' ? 3 : 1;

    // Get or create Stripe Customer for the donor
    let customerId: string;
    if (input.donorEmail) {
      const customers = await stripe.customers.list(
        {
          email: input.donorEmail,
          limit: 1,
        },
        { stripeAccount: connectedAccount.stripeAccountId }
      );

      if (customers.data.length > 0) {
        customerId = customers.data[0].id;
      } else {
        const customer = await stripe.customers.create(
          { email: input.donorEmail, name: input.donorName },
          { stripeAccount: connectedAccount.stripeAccountId }
        );
        customerId = customer.id;
      }
    } else {
      const customer = await stripe.customers.create(
        { name: input.donorName },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
      customerId = customer.id;
    }

    const coverFees = input.coverFees ?? false;
    let chargeAmount = input.amountCents;
    let platformFeeCents = Math.round(input.amountCents * PLATFORM_FEE_PERCENT);
    if (coverFees) {
      const stripeFeeRate = 0.029;
      const stripeFixedFee = 30;
      chargeAmount = Math.round(
        (input.amountCents + stripeFixedFee) / (1 - PLATFORM_FEE_PERCENT - stripeFeeRate)
      );
      platformFeeCents = Math.round(chargeAmount * PLATFORM_FEE_PERCENT);
    }

    // Create a one-off price for this donation amount
    const price = await stripe.prices.create(
      {
        currency: 'usd',
        unit_amount: chargeAmount,
        recurring: { interval, interval_count: intervalCount },
      },
      { stripeAccount: connectedAccount.stripeAccountId }
    );

    const subscription = await stripe.subscriptions.create(
      {
        customer: customerId,
        items: [{ price: price.id }],
        payment_behavior: 'default_incomplete',
        payment_settings: { save_default_payment_method: 'on_subscription' },
        application_fee_percent: PLATFORM_FEE_PERCENT * 100,
        expand: ['latest_invoice.payment_intent'],
        metadata: {
          organizationId: input.organizationId,
          donationId: input.donationId,
          referenceType: 'donation',
          recurringFrequency: frequency,
          ...(input.campaignId ? { campaignId: input.campaignId } : {}),
        },
      },
      { stripeAccount: connectedAccount.stripeAccountId }
    );

    const latestInvoice = subscription.latest_invoice as any;
    const paymentIntent = latestInvoice?.payment_intent as any;
    const clientSecret = paymentIntent?.client_secret as string | undefined;
    if (!clientSecret) {
      throw badRequest(
        'Failed to initialize payment — no client secret returned from Stripe. Please try again.'
      );
    }

    // Update donation + create payment record atomically
    const record = await withTransaction(async (trx) => {
      await trx
        .updateTable('donations')
        .set({
          is_recurring: true,
          recurring_frequency: frequency,
          stripe_subscription_id: subscription.id,
          donor_email: input.donorEmail ?? null,
          donor_name: input.donorName ?? null,
        } as any)
        .where('id', '=', input.donationId)
        .execute();

      return trx
        .insertInto('payment_records')
        .values({
          organization_id: input.organizationId,
          reference_type: 'donation',
          reference_id: input.donationId,
          stripe_payment_intent_id: paymentIntent?.id ?? null,
          stripe_customer_id: customerId,
          stripe_account_id: connectedAccount.stripeAccountId,
          amount_cents: chargeAmount,
          currency: 'usd',
          platform_fee_cents: platformFeeCents,
          status: 'pending',
          metadata: {
            donorEmail: input.donorEmail,
            donorName: input.donorName,
            stripeSubscriptionId: subscription.id,
            recurringFrequency: frequency,
            ...(coverFees ? { coverFees: true, originalAmountCents: input.amountCents } : {}),
          } as any,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    });

    return {
      clientSecret,
      paymentRecordId: record.id,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  async cancelRecurringDonation(organizationId: string, subscriptionId: string): Promise<void> {
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount) throw forbidden('Organization has no connected account');

    await stripe.subscriptions.cancel(subscriptionId, {
      stripeAccount: connectedAccount.stripeAccountId,
    } as any);

    await db
      .updateTable('donations')
      .set({ status: 'cancelled' } as any)
      .where('stripe_subscription_id' as any, '=', subscriptionId)
      .where('organization_id', '=', organizationId)
      .execute();
  },

  // ── Event Ticket Payment Intents ───────────────────────────────────────────

  async createTicketPaymentIntent(
    input: CreateTicketPaymentIntentInput
  ): Promise<{ clientSecret: string; paymentRecordId: string; stripeAccountId: string }> {
    const connectedAccount = await stripeAccountRepository.findByOrg(input.organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }

    const platformFeeCents = Math.round(input.amountCents * PLATFORM_FEE_PERCENT);

    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.create(
        {
          amount: input.amountCents,
          currency: 'usd',
          application_fee_amount: platformFeeCents,
          receipt_email: input.buyerEmail,
          description: `Event ticket purchase`,
          metadata: {
            organizationId: input.organizationId,
            attendeeId: input.attendeeId,
            eventId: input.eventId,
            ticketId: input.ticketId,
            referenceType: 'ticket',
          },
        },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(`Stripe error: ${err.message}`, 'STRIPE_ERROR');
      }
      throw err;
    }

    const record = await paymentRepository.create({
      organizationId: input.organizationId,
      referenceType: 'ticket',
      referenceId: input.attendeeId,
      stripePaymentIntentId: intent.id,
      stripeAccountId: connectedAccount.stripeAccountId,
      amountCents: input.amountCents,
      currency: 'usd',
      platformFeeCents,
      status: 'pending',
      metadata: {
        eventId: input.eventId,
        ticketId: input.ticketId,
        buyerEmail: input.buyerEmail,
        buyerName: input.buyerName,
      },
    });

    return {
      clientSecret: intent.client_secret!,
      paymentRecordId: record.id,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  // ── Public Donation (no auth — campaign page) ─────────────────────────────

  async createPublicDonationIntent(
    orgSlug: string,
    campaignSlug: string,
    input: { amountCents: number; donorEmail?: string; donorName?: string; coverFees?: boolean }
  ): Promise<{ clientSecret: string; paymentRecordId: string; stripeAccountId: string }> {
    const campaign = await campaignRepository.findBySlugForPayment(orgSlug, campaignSlug);
    if (!campaign) throw notFound('Campaign not found');

    const organizationId = campaign.organizationId;
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('This campaign is not set up to receive payments');
    }

    const basePlatformFee = Math.round(input.amountCents * PLATFORM_FEE_PERCENT);
    const coverFees = input.coverFees ?? false;
    let chargeAmount = input.amountCents;
    let platformFeeCents = basePlatformFee;
    if (coverFees) {
      const stripeFeeRate = 0.029;
      const stripeFixedFee = 30;
      chargeAmount = Math.round(
        (input.amountCents + stripeFixedFee) / (1 - PLATFORM_FEE_PERCENT - stripeFeeRate)
      );
      platformFeeCents = Math.round(chargeAmount * PLATFORM_FEE_PERCENT);
    }
    const donationRef = randomUUID();

    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.create(
        {
          amount: chargeAmount,
          currency: 'usd',
          application_fee_amount: platformFeeCents,
          receipt_email: input.donorEmail,
          description: `Donation to campaign: ${campaign.name}`,
          metadata: {
            organizationId,
            campaignId: campaign.id,
            donationRef,
            referenceType: 'donation',
          },
        },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(`Stripe error: ${err.message}`, 'STRIPE_ERROR');
      }
      throw err;
    }

    const record = await paymentRepository.create({
      organizationId,
      referenceType: 'donation',
      referenceId: donationRef,
      stripePaymentIntentId: intent.id,
      stripeAccountId: connectedAccount.stripeAccountId,
      amountCents: chargeAmount,
      currency: 'usd',
      platformFeeCents,
      status: 'pending',
      metadata: {
        donorEmail: input.donorEmail,
        donorName: input.donorName,
        campaignId: campaign.id,
        source: 'public_page',
        ...(coverFees ? { coverFees: true, originalAmountCents: input.amountCents } : {}),
      },
    });

    return {
      clientSecret: intent.client_secret!,
      paymentRecordId: record.id,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  // ── Public Ticket Intent (no auth — event page) ───────────────────────────

  async createPublicTicketIntent(
    orgSlug: string,
    eventSlug: string,
    input: {
      ticketId: string;
      quantity: 1;
      buyerFirstName: string;
      buyerLastName: string;
      buyerEmail: string;
      buyerPhone?: string;
    }
  ): Promise<{
    clientSecret: string | null;
    paymentRecordId: string | null;
    attendeeId: string;
    stripeAccountId: string | null;
  }> {
    const [event, ticket] = await Promise.all([
      eventService.getPublicEvent(orgSlug, eventSlug),
      eventTicketRepository.findById(input.ticketId),
    ]);
    const organizationId = event.organizationId;

    if (!ticket || ticket.eventId !== event.id) {
      throw notFound('Ticket type not found');
    }

    const remaining = await eventTicketRepository.getRemainingCapacity(input.ticketId);
    if (remaining !== null && remaining <= 0) {
      throw badRequest('This ticket tier is sold out');
    }

    // Create attendee now (visible in dashboard immediately)
    // Use direct insert with null created_by (public purchase, no user context)
    let attendee: any;
    try {
      attendee = await db
        .insertInto('event_attendees')
        .values({
          event_id: event.id,
          ticket_id: input.ticketId,
          first_name: input.buyerFirstName,
          last_name: input.buyerLastName,
          email: input.buyerEmail,
          phone: input.buyerPhone ?? null,
          status: 'registered',
          registration_date: new Date(),
          created_by: null,
          updated_by: null,
        } as any)
        .returningAll()
        .executeTakeFirstOrThrow();
    } catch (err: any) {
      if (err?.code === '23505' && err?.constraint === 'event_attendees_event_email_unique') {
        throw conflict('Attendee', 'email', input.buyerEmail);
      }
      throw err;
    }

    // Free ticket: skip Stripe, increment sold count immediately
    const amountCents = Math.round((ticket.price ?? 0) * 100);
    if (amountCents === 0) {
      await eventTicketRepository.incrementSoldCount(input.ticketId, 1);
      return {
        clientSecret: null,
        paymentRecordId: null,
        attendeeId: attendee.id,
        stripeAccountId: null,
      };
    }

    // Validate Stripe setup BEFORE incrementing sold count for paid tickets
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('This event is not set up to receive payments');
    }

    const platformFeeCents = Math.round(amountCents * PLATFORM_FEE_PERCENT);

    let intent: Stripe.PaymentIntent;
    try {
      intent = await stripe.paymentIntents.create(
        {
          amount: amountCents,
          currency: 'usd',
          application_fee_amount: platformFeeCents,
          receipt_email: input.buyerEmail,
          description: `Ticket: ${ticket.name ?? 'Event ticket'} — ${event.name}`,
          metadata: {
            organizationId,
            attendeeId: attendee.id,
            eventId: event.id,
            ticketId: input.ticketId,
            referenceType: 'ticket',
          },
        },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
    } catch (err) {
      if (err instanceof Stripe.errors.StripeError) {
        throw externalServiceFailed(`Stripe error: ${err.message}`, 'STRIPE_ERROR');
      }
      throw err;
    }

    // Increment sold count + create payment record atomically
    const record = await withTransaction(async (trx) => {
      await trx
        .updateTable('event_tickets')
        .set((eb: any) => ({ sold_count: eb('sold_count', '+', 1) }))
        .where('id', '=', input.ticketId)
        .execute();

      return trx
        .insertInto('payment_records')
        .values({
          organization_id: organizationId,
          reference_type: 'ticket',
          reference_id: attendee.id,
          stripe_payment_intent_id: intent.id,
          stripe_account_id: connectedAccount.stripeAccountId,
          amount_cents: amountCents,
          currency: 'usd',
          platform_fee_cents: platformFeeCents,
          status: 'pending',
          metadata: {
            eventId: event.id,
            ticketId: input.ticketId,
            buyerEmail: input.buyerEmail,
            buyerName: `${input.buyerFirstName} ${input.buyerLastName}`,
            source: 'public_page',
          } as any,
        })
        .returningAll()
        .executeTakeFirstOrThrow();
    });

    return {
      clientSecret: intent.client_secret!,
      paymentRecordId: record.id,
      attendeeId: attendee.id,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  // ── Refunds ────────────────────────────────────────────────────────────────

  async refundPayment(input: RefundInput): Promise<PaymentRecord> {
    const record = await paymentRepository.findById(input.paymentRecordId, input.organizationId);
    if (!record) throw notFound('Payment record not found');
    if (record.status !== 'succeeded') {
      throw badRequest('Only succeeded payments can be refunded');
    }
    if (!record.stripePaymentIntentId) {
      throw badRequest('Payment has no Stripe intent');
    }

    const refundAmount = input.amountCents ?? record.amountCents;

    const stripeAccountId =
      record.stripeAccountId ??
      (await stripeAccountRepository.findByOrg(input.organizationId))?.stripeAccountId;

    if (!stripeAccountId) {
      throw badRequest(
        'Cannot process refund — no Stripe connected account found for this organization'
      );
    }

    const refund = await stripe.refunds.create(
      {
        payment_intent: record.stripePaymentIntentId,
        amount: refundAmount,
        reason: input.reason ?? 'requested_by_customer',
      },
      { stripeAccount: stripeAccountId }
    );

    // Mark refund + sync donation status atomically
    await withTransaction(async (trx) => {
      await trx
        .updateTable('payment_records')
        .set({
          status: refundAmount >= record.amountCents ? 'refunded' : 'partially_refunded',
          refunded_at: new Date(),
          refund_amount_cents: refundAmount,
          stripe_refund_id: refund.id,
        })
        .where('id', '=', record.id)
        .where('organization_id', '=', input.organizationId)
        .execute();

      if (record.referenceType === 'donation' && record.referenceId) {
        const totalRefunded = (record.refundAmountCents ?? 0) + refundAmount;
        const newStatus = totalRefunded >= record.amountCents ? 'refunded' : 'partially_refunded';
        await trx
          .updateTable('donations')
          .set({ status: newStatus } as any)
          .where('id', '=', record.referenceId)
          .where('organization_id', '=', input.organizationId)
          .execute();
      }
    });

    return (await paymentRepository.findById(record.id, input.organizationId))!;
  },

  // ── Subscription / Billing ─────────────────────────────────────────────────

  async getOrCreateSubscription(organizationId: string, orgEmail: string): Promise<Subscription> {
    const existing = await subscriptionRepository.findByOrg(organizationId);
    if (existing) return existing;

    const customer = await stripe.customers.create({
      email: orgEmail,
      metadata: { organizationId },
    });

    return subscriptionRepository.upsert({
      organizationId,
      stripeCustomerId: customer.id,
      plan: 'free',
      status: 'active',
    });
  },

  async createSubscriptionCheckout(
    organizationId: string,
    orgEmail: string,
    plan: 'starter' | 'growth' | 'enterprise',
    successUrl: string,
    cancelUrl: string
  ): Promise<string> {
    const subscription = await paymentService.getOrCreateSubscription(organizationId, orgEmail);
    const priceId = PLAN_PRICE_IDS[plan];
    if (!priceId) throw badRequest(`No price configured for plan: ${plan}`);

    const session = await stripe.checkout.sessions.create({
      customer: subscription.stripeCustomerId,
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      metadata: { organizationId, plan },
    });

    return session.url!;
  },

  async createCustomerPortalSession(organizationId: string, returnUrl: string): Promise<string> {
    const subscription = await subscriptionRepository.findByOrg(organizationId);
    if (!subscription) throw notFound('No billing account found');

    const session = await stripe.billingPortal.sessions.create({
      customer: subscription.stripeCustomerId,
      return_url: returnUrl,
    });

    return session.url;
  },

  // ── Payment Records ────────────────────────────────────────────────────────

  async listPayments(organizationId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    return paymentRepository.listByOrg(organizationId, limit, offset);
  },

  async getPayment(id: string, organizationId: string): Promise<PaymentRecord> {
    const record = await paymentRepository.findById(id, organizationId);
    if (!record) throw notFound('Payment record not found');
    return record;
  },

  // ── Saved Payment Methods ──────────────────────────────────────────────────

  async createSetupIntent(
    organizationId: string,
    contactId: string,
    contactEmail: string,
    contactName?: string
  ): Promise<{ clientSecret: string; stripeCustomerId: string; stripeAccountId: string }> {
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }

    // Get or create Stripe Customer on the connected account
    let customerId: string;
    const customers = await stripe.customers.list(
      { email: contactEmail, limit: 1 },
      { stripeAccount: connectedAccount.stripeAccountId }
    );
    if (customers.data.length > 0) {
      customerId = customers.data[0].id;
    } else {
      const customer = await stripe.customers.create(
        { email: contactEmail, name: contactName },
        { stripeAccount: connectedAccount.stripeAccountId }
      );
      customerId = customer.id;
    }

    const setupIntent = await stripe.setupIntents.create(
      {
        customer: customerId,
        payment_method_types: ['card'],
        metadata: { organizationId, contactId },
      },
      { stripeAccount: connectedAccount.stripeAccountId }
    );

    if (!setupIntent.client_secret) {
      throw badRequest('Failed to create setup intent — no client secret returned from Stripe');
    }

    return {
      clientSecret: setupIntent.client_secret,
      stripeCustomerId: customerId,
      stripeAccountId: connectedAccount.stripeAccountId,
    };
  },

  async savePaymentMethodFromStripe(
    organizationId: string,
    contactId: string,
    stripePaymentMethodId: string
  ): Promise<SavedPaymentMethod> {
    const connectedAccount = await stripeAccountRepository.findByOrg(organizationId);
    if (!connectedAccount?.chargesEnabled) {
      throw forbidden('Organization is not set up to receive payments');
    }
    const stripeAccountId = connectedAccount.stripeAccountId;

    const pm = await stripe.paymentMethods.retrieve(stripePaymentMethodId, {
      stripeAccount: stripeAccountId,
    });
    const stripeCustomerId =
      typeof pm.customer === 'string' ? pm.customer : (pm.customer?.id ?? '');

    const existing = await savedPaymentMethodRepository.listByContact(organizationId, contactId);
    const isFirst = existing.length === 0;

    return savedPaymentMethodRepository.create({
      organizationId,
      contactId,
      stripeCustomerId,
      stripePaymentMethodId: pm.id,
      stripeAccountId,
      type: pm.type,
      brand: pm.card?.brand ?? null,
      last4: pm.card?.last4 ?? null,
      expMonth: pm.card?.exp_month ?? null,
      expYear: pm.card?.exp_year ?? null,
      isDefault: isFirst,
    });
  },

  async listSavedPaymentMethods(
    organizationId: string,
    contactId: string
  ): Promise<SavedPaymentMethod[]> {
    return savedPaymentMethodRepository.listByContact(organizationId, contactId);
  },

  async deleteSavedPaymentMethod(id: string, organizationId: string): Promise<void> {
    const method = await savedPaymentMethodRepository.findById(id, organizationId);
    if (!method) throw notFound('Payment method not found');

    try {
      await stripe.paymentMethods.detach(method.stripePaymentMethodId, {
        stripeAccount: method.stripeAccountId,
      });
    } catch {
      // Payment method may already be detached on Stripe side
    }

    await savedPaymentMethodRepository.delete(id, organizationId);
  },

  async setDefaultPaymentMethod(
    id: string,
    organizationId: string,
    contactId: string
  ): Promise<void> {
    const method = await savedPaymentMethodRepository.findById(id, organizationId);
    if (!method) throw notFound('Payment method not found');
    await savedPaymentMethodRepository.setDefault(id, organizationId, contactId);
  },
};
