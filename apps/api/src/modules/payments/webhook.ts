import type { FastifyRequest, FastifyReply } from 'fastify';
import { stripe } from '../../infrastructure/stripe/client.js';
import { env } from '../../infrastructure/env.js';
import {
  paymentRepository,
  stripeAccountRepository,
  subscriptionRepository,
  webhookEventRepository,
} from './repository.js';
import { eventAttendeeRepository } from '../events/repositories/event-attendee.repository.js';
import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import { emailService } from '../../infrastructure/email/index.js';
import { queues } from '../../infrastructure/jobs/queues.js';
import { logger } from '../../infrastructure/observability/index.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import type Stripe from 'stripe';
import { PLATFORM_FEE_PERCENT } from './types.js';

export async function handleStripeWebhook(request: FastifyRequest, reply: FastifyReply) {
  const sig = request.headers['stripe-signature'];
  if (!sig) {
    return reply.status(400).send({ error: 'Missing stripe-signature header' });
  }

  if (!env.STRIPE_WEBHOOK_SECRET) {
    logger.error('STRIPE_WEBHOOK_SECRET not configured - rejecting webhook');
    return reply.status(500).send({ error: 'Webhook not configured' });
  }

  let event: Stripe.Event;
  try {
    const rawBody = (request as any).rawBody as Buffer | string;
    event = stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    logger.warn({ err: err.message }, 'Stripe webhook signature verification failed');
    return reply.status(400).send({ error: 'Webhook signature verification failed' });
  }

  // Idempotency check
  const alreadyProcessed = await webhookEventRepository.isProcessed(event.id);
  if (alreadyProcessed) {
    return reply.status(200).send({ received: true, duplicate: true });
  }

  // Record before processing to prevent double-processing on retry
  await webhookEventRepository.record({
    stripeEventId: event.id,
    eventType: event.type,
    livemode: event.livemode,
    payload: event as unknown as Record<string, any>,
  });

  try {
    await dispatchWebhookEvent(event);
  } catch (err) {
    // Log but return 200 — Stripe will retry if we return non-2xx
    logger.error({ err, eventType: event.type, eventId: event.id }, 'Webhook handler error');
  }

  return reply.status(200).send({ received: true });
}

async function dispatchWebhookEvent(event: Stripe.Event) {
  switch (event.type) {
    // ── Payment Intent ───────────────────────────────────────────────────────
    case 'payment_intent.succeeded': {
      const intent = event.data.object as Stripe.PaymentIntent;
      await paymentRepository.updateStatus(intent.id, 'succeeded', {
        stripeChargeId:
          typeof intent.latest_charge === 'string'
            ? intent.latest_charge
            : intent.latest_charge?.id,
      });
      logger.info({ intentId: intent.id }, 'Payment succeeded');

      // Generate receipt for donations
      if (intent.metadata?.referenceType === 'donation' && intent.metadata?.donationId) {
        await handleDonationReceipt(
          intent.metadata.donationId,
          intent.metadata.organizationId
        ).catch((err) =>
          logger.error(
            { err, donationId: intent.metadata.donationId },
            'Failed to generate donation receipt'
          )
        );
      }

      // Send ticket confirmation email
      if (intent.metadata?.referenceType === 'ticket' && intent.metadata?.attendeeId) {
        await sendTicketConfirmationEmail(
          intent.metadata.attendeeId,
          intent.metadata.eventId
        ).catch((err) =>
          logger.error(
            { err, attendeeId: intent.metadata.attendeeId },
            'Failed to send ticket confirmation email'
          )
        );
      }
      break;
    }

    case 'payment_intent.payment_failed': {
      const intent = event.data.object as Stripe.PaymentIntent;
      const lastError = intent.last_payment_error;
      await paymentRepository.updateStatus(intent.id, 'failed', {
        failureCode: lastError?.code ?? 'unknown',
        failureMessage: lastError?.message ?? 'Payment failed',
      });
      logger.info({ intentId: intent.id }, 'Payment failed');

      if (intent.metadata?.referenceType === 'donation' && intent.metadata?.donationId) {
        eventBus.publish(DomainEvents.DONATION_FAILED, {
          donationId: intent.metadata.donationId,
          organizationId: intent.metadata.organizationId,
          failureCode: lastError?.code,
          failureMessage: lastError?.message,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }
      break;
    }

    case 'payment_intent.processing': {
      const intent = event.data.object as Stripe.PaymentIntent;
      await paymentRepository.updateStatus(intent.id, 'processing');
      break;
    }

    // ── Stripe Connect Account ───────────────────────────────────────────────
    case 'account.updated': {
      const account = event.data.object as Stripe.Account;
      const wasOnboarded = await stripeAccountRepository.findByStripeId(account.id);
      const wasComplete = wasOnboarded?.onboardingComplete ?? false;

      await stripeAccountRepository.updateCapabilities(account.id, {
        chargesEnabled: account.charges_enabled,
        payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        onboardingComplete: account.details_submitted && account.charges_enabled,
      });
      logger.info({ accountId: account.id }, 'Stripe account updated');

      // Detect onboarding completion transition
      const nowComplete = account.details_submitted && account.charges_enabled;
      if (!wasComplete && nowComplete && wasOnboarded?.organizationId) {
        eventBus.publish(DomainEvents.STRIPE_CONNECT_ACTIVATED, {
          organizationId: wasOnboarded.organizationId,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }
      break;
    }

    // ── Subscription ─────────────────────────────────────────────────────────
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const organizationId = sub.metadata?.organizationId;
      if (!organizationId) break;

      const plan = (sub.metadata?.plan as string) ?? 'starter';
      const periodStart = (sub as any).current_period_start as number | undefined;
      const periodEnd = (sub as any).current_period_end as number | undefined;
      await subscriptionRepository.upsert({
        organizationId,
        stripeCustomerId: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
        stripeSubscriptionId: sub.id,
        plan,
        status: sub.status,
        currentPeriodStart: periodStart ? new Date(periodStart * 1000) : undefined,
        currentPeriodEnd: periodEnd ? new Date(periodEnd * 1000) : undefined,
        cancelAtPeriodEnd: sub.cancel_at_period_end,
        canceledAt: sub.canceled_at ? new Date(sub.canceled_at * 1000) : undefined,
      });

      // Publish subscription.created only for new platform subscriptions
      if (event.type === 'customer.subscription.created' && sub.metadata?.plan) {
        eventBus.publish(DomainEvents.SUBSCRIPTION_CREATED, {
          organizationId,
          plan,
          status: sub.status,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const organizationId = sub.metadata?.organizationId;
      if (!organizationId) break;

      // Platform subscription (billing)
      if (sub.metadata?.plan) {
        await subscriptionRepository.upsert({
          organizationId,
          stripeCustomerId: typeof sub.customer === 'string' ? sub.customer : sub.customer.id,
          stripeSubscriptionId: sub.id,
          plan: 'free',
          status: 'canceled',
          canceledAt: new Date(),
        });

        eventBus.publish(DomainEvents.SUBSCRIPTION_CANCELED, {
          organizationId,
          plan: sub.metadata.plan,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      // Recurring donor subscription — mark donation(s) as failed
      if (sub.metadata?.referenceType === 'donation') {
        await db
          .updateTable('donations')
          .set({ status: 'failed' } as any)
          .where('stripe_subscription_id' as any, '=', sub.id)
          .where('organization_id', '=', organizationId)
          .execute();
        logger.info(
          { subscriptionId: sub.id, organizationId },
          'Recurring donation subscription canceled'
        );

        eventBus.publish(DomainEvents.DONATION_RECURRING_CANCELED, {
          subscriptionId: sub.id,
          organizationId,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }
      break;
    }

    // ── Recurring Invoice Events ─────────────────────────────────────────────

    case 'invoice.payment_succeeded': {
      const invoice = event.data.object as Stripe.Invoice;
      const invoiceAny = invoice as any;
      const subRef =
        invoiceAny.subscription ?? invoiceAny.parent?.subscription_details?.subscription ?? null;
      const sub = subRef ? (typeof subRef === 'string' ? subRef : subRef.id) : null;

      if (!sub) break;

      // Fetch the subscription to get metadata
      const subscription = await stripe.subscriptions.retrieve(sub).catch(() => null);
      if (!subscription) break;

      const organizationId = subscription.metadata?.organizationId;
      const originalDonationId = subscription.metadata?.donationId;
      const recurringFrequency = subscription.metadata?.recurringFrequency;

      if (!organizationId || subscription.metadata?.referenceType !== 'donation') break;

      // Skip the first invoice (handled by payment_intent.succeeded)
      if (invoice.billing_reason === 'subscription_create') break;

      // Fetch original donation to clone
      const originalDonation = originalDonationId
        ? await db
            .selectFrom('donations')
            .selectAll()
            .where('id', '=', originalDonationId)
            .executeTakeFirst()
        : null;

      // Create donation + payment record atomically
      const newDonation = await withTransaction(async (trx) => {
        const donation = await trx
          .insertInto('donations')
          .values({
            organization_id: organizationId,
            campaign_id: (originalDonation as any)?.campaignId ?? null,
            contact_id: (originalDonation as any)?.contactId ?? null,
            amount: (invoice.amount_paid ?? 0) / 100,
            currency: invoice.currency ?? 'usd',
            status: 'completed',
            payment_method: 'card',
            stripe_payment_intent_id:
              typeof invoiceAny.payment_intent === 'string'
                ? invoiceAny.payment_intent
                : (invoiceAny.payment_intent?.id ?? null),
            is_recurring: true,
            recurring_frequency: recurringFrequency ?? null,
            stripe_subscription_id: sub,
            date: new Date(),
          } as any)
          .returningAll()
          .executeTakeFirstOrThrow();

        await paymentRepository.create({
          organizationId,
          referenceType: 'donation',
          referenceId: donation.id,
          stripePaymentIntentId:
            typeof invoiceAny.payment_intent === 'string'
              ? invoiceAny.payment_intent
              : (invoiceAny.payment_intent?.id ?? undefined),
          amountCents: invoice.amount_paid ?? 0,
          currency: invoice.currency ?? 'usd',
          platformFeeCents: Math.round((invoice.amount_paid ?? 0) * PLATFORM_FEE_PERCENT),
          status: 'succeeded',
          metadata: { stripeInvoiceId: invoice.id },
        });

        return donation;
      });

      await handleDonationReceipt(newDonation.id, organizationId).catch((err) =>
        logger.error(
          { err, donationId: newDonation.id },
          'Failed to generate receipt for recurring donation'
        )
      );

      logger.info(
        { invoiceId: invoice.id, donationId: newDonation.id },
        'Recurring donation invoice payment succeeded'
      );
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice;
      const invoiceAny2 = invoice as any;
      const subRef2 =
        invoiceAny2.subscription ?? invoiceAny2.parent?.subscription_details?.subscription ?? null;
      const sub = subRef2 ? (typeof subRef2 === 'string' ? subRef2 : subRef2.id) : null;

      if (!sub) break;

      const subscription = await stripe.subscriptions.retrieve(sub).catch(() => null);
      if (!subscription) break;

      const organizationId = subscription.metadata?.organizationId;
      if (!organizationId || subscription.metadata?.referenceType !== 'donation') break;

      await db
        .updateTable('donations')
        .set({ status: 'failed' } as any)
        .where('stripe_subscription_id' as any, '=', sub)
        .where('organization_id', '=', organizationId)
        .execute();

      // Publish appropriate failure event
      if (subscription.metadata?.referenceType === 'donation') {
        eventBus.publish(DomainEvents.DONATION_FAILED, {
          subscriptionId: sub,
          organizationId,
          invoiceId: invoice.id,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      } else if (subscription.metadata?.plan) {
        eventBus.publish(DomainEvents.SUBSCRIPTION_PAYMENT_FAILED, {
          organizationId,
          plan: subscription.metadata.plan,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      logger.info(
        { invoiceId: invoice.id, subscriptionId: sub },
        'Recurring donation invoice payment failed'
      );
      break;
    }

    // ── Checkout Session ─────────────────────────────────────────────────────
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      logger.info({ sessionId: session.id, mode: session.mode }, 'Checkout completed');
      // Subscription details come via customer.subscription.* events
      break;
    }

    case 'charge.refunded': {
      const charge = event.data.object as Stripe.Charge;
      const donationId = charge.metadata?.donationId;
      const organizationId = charge.metadata?.organizationId;

      if (donationId && organizationId) {
        eventBus.publish(DomainEvents.DONATION_REFUNDED, {
          donationId,
          organizationId,
          chargeId: charge.id,
          amount: charge.amount_refunded,
        }).catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      logger.info({ chargeId: charge.id }, 'Charge refunded');
      break;
    }

    default:
      logger.debug({ eventType: event.type }, 'Unhandled webhook event type');
  }
}

async function handleDonationReceipt(donationId: string, organizationId: string): Promise<void> {
  const donation = await db
    .selectFrom('donations as d')
    .leftJoin('contacts as c', 'c.id', 'd.contact_id')
    .leftJoin('organizations as o', 'o.id', 'd.organization_id')
    .select([
      'd.id',
      'd.amount',
      'd.currency',
      'd.date',
      'd.receipt_number',
      'd.is_recurring',
      'd.recurring_frequency',
      'd.donor_email',
      'd.donor_name',
      'c.first_name',
      'c.last_name',
      'c.email as contact_email',
      'o.name as org_name',
    ] as any)
    .where('d.id', '=', donationId)
    .where('d.organization_id', '=', organizationId)
    .executeTakeFirst();

  if (!donation) return;

  // Generate receipt number if not already set
  const date = new Date((donation as any).date ?? new Date());
  const yyyymm = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}`;
  const receiptNumber = `RCP-${yyyymm}-${donationId.slice(0, 8).toUpperCase()}`;

  await db
    .updateTable('donations')
    .set({ receipt_number: receiptNumber } as any)
    .where('id', '=', donationId)
    .execute();

  const donorName =
    ((donation as any).donorName ??
      [(donation as any).firstName, (donation as any).lastName].filter(Boolean).join(' ')) ||
    'Valued Donor';

  const toEmail = (donation as any).donorEmail ?? (donation as any).contactEmail;

  if (!toEmail) return;

  const amount = (donation as any).amount ?? 0;
  const currency = (donation as any).currency ?? 'USD';
  const amountFormatted = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
  }).format(amount);
  const dateFormatted = date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const orgName = (donation as any).orgName ?? 'Your Organization';
  const isRecurring = (donation as any).isRecurring ?? false;
  const recurringFrequency = (donation as any).recurringFrequency;

  await queues.emails.add('send-email', {
    type: 'donation-receipt',
    payload: {
      to: toEmail,
      donorName,
      amount: amountFormatted,
      date: dateFormatted,
      receiptNumber,
      organizationName: orgName,
      isRecurring,
      recurringFrequency,
    },
  });

  logger.info({ donationId, receiptNumber }, 'Donation receipt queued');
}

async function sendTicketConfirmationEmail(attendeeId: string, eventId: string): Promise<void> {
  const [attendee, eventRow] = await Promise.all([
    eventAttendeeRepository.findById(attendeeId),
    db
      .selectFrom('events as e')
      .where('e.id', '=', eventId)
      .select(['e.name', 'e.start_date', 'e.venue_name', 'e.is_virtual', 'e.virtual_url'])
      .executeTakeFirst(),
  ]);

  if (!attendee || !eventRow) return;

  const startDate = eventRow.start_date
    ? new Date(eventRow.start_date).toLocaleDateString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : 'TBD';
  const startTime = eventRow.start_date
    ? new Date(eventRow.start_date).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : '';
  const venue = (eventRow.is_virtual ? 'Virtual Event' : eventRow.venue_name) ?? 'TBD';

  await queues.emails.add('send-email', {
    type: 'event-registration',
    payload: {
      to: attendee.email,
      attendeeName: attendee.first_name ?? 'Attendee',
      eventName: eventRow.name,
      startDate,
      startTime: startTime || undefined,
      venue,
      isVirtual: eventRow.is_virtual ?? false,
      virtualUrl: eventRow.virtual_url ?? undefined,
    },
  });
}
