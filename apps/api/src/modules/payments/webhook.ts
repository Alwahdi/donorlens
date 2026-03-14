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
import { cache } from '../../infrastructure/cache/redis.js';

export async function handleStripeWebhook(request: FastifyRequest, reply: FastifyReply) {
  const sig = request.headers['stripe-signature'];
  if (!sig) {
    return reply.status(400).send({ error: 'Missing stripe-signature header' });
  }

  if (!env.STRIPE_WEBHOOK_SECRET) {
    logger.error('STRIPE_WEBHOOK_SECRET not configured - rejecting webhook');
    return reply.status(503).send({ error: 'Webhook not configured' });
  }

  let event: Stripe.Event;
  try {
    const rawBody = (request as any).rawBody as Buffer | string;
    event = stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET);
  } catch (err: any) {
    logger.warn({ err: err.message }, 'Stripe webhook signature verification failed');
    return reply.status(400).send({ error: 'Webhook signature verification failed' });
  }

  // Atomic idempotency: INSERT ... ON CONFLICT DO NOTHING, then check if we won the race
  const inserted = await webhookEventRepository.recordIfNew({
    stripeEventId: event.id,
    eventType: event.type,
    livemode: event.livemode,
    payload: event as unknown as Record<string, any>,
  });

  if (!inserted) {
    return reply.status(200).send({ received: true, duplicate: true });
  }

  try {
    await dispatchWebhookEvent(event);
  } catch (err) {
    logger.error({ err, eventType: event.type, eventId: event.id }, 'Webhook handler error');
    await webhookEventRepository.markFailed(
      event.id,
      err instanceof Error ? err.message : 'Unknown error'
    );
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

      // Handle donation completion
      if (intent.metadata?.referenceType === 'donation') {
        // Validate the org owns this Stripe account
        const intentAccount =
          typeof (intent as any).account === 'string' ? (intent as any).account : undefined;
        if (intentAccount && intent.metadata?.organizationId) {
          const knownAccount = await stripeAccountRepository.findByStripeId(intentAccount);
          if (
            knownAccount &&
            (knownAccount.organizationId ?? (knownAccount as any).organization_id) !==
              intent.metadata.organizationId
          ) {
            logger.warn(
              { organizationId: intent.metadata.organizationId, stripeAccount: intentAccount },
              'Payment intent metadata.organizationId does not match Stripe account owner'
            );
            break;
          }
        }

        let donationId: string | undefined = intent.metadata.donationId;

        // Public donations don't have a donationId — create the donation row now
        if (!donationId && intent.metadata.donationRef) {
          donationId = await handlePublicDonationCreation(intent).catch(
            async (err): Promise<undefined> => {
              logger.error({ err, intentId: intent.id }, 'Failed to create public donation record');
              await paymentRepository
                .updateStatus(intent.id, 'requires_action', {
                  failureMessage: `Donation record creation failed: ${err instanceof Error ? err.message : 'unknown error'}`,
                })
                .catch((e) =>
                  logger.warn(
                    { err: e, intentId: intent.id },
                    'Failed to flag payment record after donation creation failure'
                  )
                );
              return undefined;
            }
          );
        }

        if (donationId) {
          // Mark donation completed + update contact totals atomically
          await withTransaction(async (trx) => {
            await trx
              .updateTable('donations')
              .set({ status: 'completed' } as any)
              .where('id', '=', donationId)
              .where('status', '=', 'pending')
              .execute();

            // Update contact totals ONLY for non-public donations.
            // Public donations already have their totals updated in handlePublicDonationCreation.
            if (!intent.metadata.donationRef) {
              const donation: any = await trx
                .selectFrom('donations')
                .select(['contact_id', 'amount', 'date', 'campaign_id'])
                .where('id', '=', donationId)
                .executeTakeFirst();
              const donorContactId = donation?.contactId ?? donation?.contact_id;
              if (donorContactId) {
                await trx
                  .updateTable('contacts')
                  .set((eb: any) => ({
                    total_given: eb('total_given', '+', Number(donation.amount)),
                    total_gifts: eb('total_gifts', '+', 1),
                    last_gift_date: donation.date,
                  }))
                  .where('id', '=', donorContactId)
                  .execute();
              }
            }
          });

          await handleDonationReceipt(donationId, intent.metadata.organizationId).catch((err) =>
            logger.error({ err, donationId }, 'Failed to generate donation receipt')
          );
        }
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
        eventBus
          .publish(DomainEvents.DONATION_FAILED, {
            donationId: intent.metadata.donationId,
            organizationId: intent.metadata.organizationId,
            failureCode: lastError?.code,
            failureMessage: lastError?.message,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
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
        eventBus
          .publish(DomainEvents.STRIPE_CONNECT_ACTIVATED, {
            organizationId: wasOnboarded.organizationId,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
      }
      break;
    }

    // ── Subscription ─────────────────────────────────────────────────────────
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const organizationId = sub.metadata?.organizationId;
      if (!organizationId) break;

      // Validate the org actually owns this Stripe account
      const subAccount =
        typeof (sub as any).account === 'string' ? (sub as any).account : undefined;
      if (subAccount) {
        const knownAccount = await stripeAccountRepository.findByStripeId(subAccount);
        if (
          knownAccount &&
          (knownAccount.organizationId ?? (knownAccount as any).organization_id) !== organizationId
        ) {
          logger.warn(
            { organizationId, stripeAccount: subAccount },
            'Subscription metadata.organizationId does not match Stripe account owner'
          );
          break;
        }
      }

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
        eventBus
          .publish(DomainEvents.SUBSCRIPTION_CREATED, {
            organizationId,
            plan,
            status: sub.status,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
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

        eventBus
          .publish(DomainEvents.SUBSCRIPTION_CANCELED, {
            organizationId,
            plan: sub.metadata.plan,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      // Recurring donor subscription — mark donation(s) as cancelled
      if (sub.metadata?.referenceType === 'donation') {
        await db
          .updateTable('donations')
          .set({ status: 'cancelled' } as any)
          .where('stripe_subscription_id' as any, '=', sub.id)
          .where('organization_id', '=', organizationId)
          .execute();
        logger.info(
          { subscriptionId: sub.id, organizationId },
          'Recurring donation subscription canceled'
        );

        eventBus
          .publish(DomainEvents.DONATION_RECURRING_CANCELED, {
            subscriptionId: sub.id,
            organizationId,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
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

      // Check if the original payment had coverFees — use base amount for donation
      const originalPaymentRecord = originalDonationId
        ? await paymentRepository.findByDonationId(originalDonationId, organizationId)
        : null;
      const originalAmountCents = originalPaymentRecord?.metadata?.originalAmountCents as
        | number
        | undefined;
      const donationAmountCents = originalAmountCents ?? invoice.amount_paid ?? 0;

      if (donationAmountCents <= 0) {
        logger.warn(
          { invoiceId: invoice.id, subscriptionId: sub, organizationId },
          'Skipping zero-amount recurring donation'
        );
        return;
      }

      // Guard against duplicate recurring donations from replayed webhooks
      const paymentIntentId =
        typeof invoiceAny.payment_intent === 'string'
          ? invoiceAny.payment_intent
          : invoiceAny.payment_intent?.id;
      if (paymentIntentId) {
        const existingDonation = await db
          .selectFrom('donations')
          .select('id')
          .where('stripe_payment_intent_id', '=', paymentIntentId)
          .where('organization_id', '=', organizationId)
          .executeTakeFirst();
        if (existingDonation) {
          logger.info({ paymentIntentId, organizationId }, 'Duplicate recurring donation skipped');
          break;
        }
      }

      // Create donation + payment record atomically
      const newDonation = await withTransaction(async (trx) => {
        const donation = await trx
          .insertInto('donations')
          .values({
            organization_id: organizationId,
            campaign_id: (originalDonation as any)?.campaignId ?? null,
            contact_id: (originalDonation as any)?.contactId ?? null,
            amount: donationAmountCents / 100,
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

        // Resolve stripeAccountId from the original payment or org lookup
        const recurringStripeAccountId =
          originalPaymentRecord?.stripeAccountId ??
          (await stripeAccountRepository.findByOrg(organizationId))?.stripeAccountId ??
          undefined;

        await paymentRepository.create({
          organizationId,
          referenceType: 'donation',
          referenceId: donation.id,
          stripePaymentIntentId:
            typeof invoiceAny.payment_intent === 'string'
              ? invoiceAny.payment_intent
              : (invoiceAny.payment_intent?.id ?? undefined),
          stripeAccountId: recurringStripeAccountId,
          amountCents: donationAmountCents,
          currency: invoice.currency ?? 'usd',
          platformFeeCents: Math.round(donationAmountCents * PLATFORM_FEE_PERCENT),
          status: 'succeeded',
          metadata: {
            stripeInvoiceId: invoice.id,
            ...(originalAmountCents ? { originalAmountCents } : {}),
          },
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

      // ── Dunning escalation for recurring donations ──
      const { recurringDonationRepository } = await import('../recurring-donations/repository.js');
      const recurringSub = await recurringDonationRepository.findByStripeSubscriptionId(
        sub,
        organizationId
      );
      if (recurringSub) {
        const s = recurringSub as any;
        const retryCount = (s.retryCount ?? 0) + 1;
        let dunningStage: string;
        if (retryCount <= 1) dunningStage = 'gentle_reminder';
        else if (retryCount <= 3) dunningStage = 'urgent';
        else dunningStage = 'final_notice';

        await recurringDonationRepository.update(
          s.id,
          {
            status: 'past_due',
            retry_count: retryCount,
            last_failure_at: new Date(),
            last_failure_code: (invoice as any).last_finalization_error?.code ?? 'unknown',
            last_failure_message:
              (invoice as any).last_finalization_error?.message ?? 'Payment failed',
            dunning_stage: dunningStage,
            dunning_started_at: s.dunningStartedAt ? undefined : new Date(),
          },
          organizationId
        );

        await recurringDonationRepository.createDunningEvent({
          recurring_subscription_id: s.id,
          organization_id: organizationId,
          event_type: 'payment_failed',
          metadata: { retryCount, dunningStage, invoiceId: invoice.id },
        });

        // Send dunning email if donor has email
        const donorEmail = s.donorEmail ?? s.donor_email;
        if (donorEmail) {
          const org = await db
            .selectFrom('organizations')
            .select('name')
            .where('id', '=', organizationId)
            .executeTakeFirst();
          const amount = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
          }).format(s.amountCents / 100);
          const frontendUrl = env.FRONTEND_URL || 'http://localhost:3000';

          await queues.emails.add('send-email', {
            type: 'recurring-donation-failed',
            payload: {
              to: donorEmail,
              donorName: s.donorName ?? s.donor_name ?? 'Valued Donor',
              amount,
              organizationName: (org as any)?.name ?? 'Your Organization',
              updatePaymentUrl: `${frontendUrl}/portal/update-payment`,
            },
          });
        }

        eventBus
          .publish(DomainEvents.RECURRING_DONATION_PAYMENT_FAILED, {
            subscriptionId: s.id,
            organizationId,
            dunningStage,
            retryCount,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      // Publish appropriate failure event
      if (subscription.metadata?.referenceType === 'donation') {
        eventBus
          .publish(DomainEvents.DONATION_FAILED, {
            subscriptionId: sub,
            organizationId,
            invoiceId: invoice.id,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
      } else if (subscription.metadata?.plan) {
        eventBus
          .publish(DomainEvents.SUBSCRIPTION_PAYMENT_FAILED, {
            organizationId,
            plan: subscription.metadata.plan,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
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
        eventBus
          .publish(DomainEvents.DONATION_REFUNDED, {
            donationId,
            organizationId,
            chargeId: charge.id,
            amount: charge.amount_refunded,
          })
          .catch((err) => logger.warn({ err }, 'Event publish failed'));
      }

      // Sync payment record + donation status atomically
      if (charge.payment_intent) {
        const intentId =
          typeof charge.payment_intent === 'string'
            ? charge.payment_intent
            : charge.payment_intent.id;
        const record = await paymentRepository.findByIntentId(intentId);
        if (record) {
          const isFullRefund = charge.amount_refunded >= charge.amount;

          await withTransaction(async (trx) => {
            await trx
              .updateTable('payment_records')
              .set({
                status: isFullRefund ? 'refunded' : 'partially_refunded',
                refunded_at: new Date(),
                refund_amount_cents: charge.amount_refunded,
                stripe_refund_id: charge.id,
              })
              .where('id', '=', record.id)
              .where('organization_id', '=', record.organizationId)
              .execute();

            if (record.referenceType === 'donation' && record.referenceId) {
              await trx
                .updateTable('donations')
                .set({ status: isFullRefund ? 'refunded' : 'partially_refunded' } as any)
                .where('id', '=', record.referenceId)
                .where('organization_id', '=', record.organizationId)
                .execute();
            }
          });
        }
      }

      logger.info({ chargeId: charge.id }, 'Charge refunded');
      break;
    }

    case 'charge.dispute.created': {
      const dispute = event.data.object as Stripe.Dispute;
      const intentId =
        typeof dispute.payment_intent === 'string'
          ? dispute.payment_intent
          : dispute.payment_intent?.id;

      if (intentId) {
        const record = await paymentRepository.findByIntentId(intentId);
        if (record) {
          await paymentRepository.updateStatus(intentId, 'disputed');

          if (record.referenceType === 'donation' && record.referenceId) {
            eventBus
              .publish(DomainEvents.DONATION_DISPUTED, {
                donationId: record.referenceId,
                organizationId: record.organizationId,
                disputeId: dispute.id,
                reason: dispute.reason,
                amount: dispute.amount,
              })
              .catch((err) => logger.warn({ err }, 'Event publish failed'));
          }
        }
      }

      logger.warn({ disputeId: dispute.id, reason: dispute.reason }, 'Stripe dispute opened');
      break;
    }

    case 'charge.dispute.closed': {
      const dispute = event.data.object as Stripe.Dispute;
      const intentId =
        typeof dispute.payment_intent === 'string'
          ? dispute.payment_intent
          : dispute.payment_intent?.id;

      if (intentId) {
        const record = await paymentRepository.findByIntentId(intentId);
        if (record) {
          const newStatus = dispute.status === 'won' ? 'succeeded' : 'refunded';
          const donationStatus = dispute.status === 'won' ? 'completed' : 'refunded';

          await withTransaction(async (trx) => {
            await trx
              .updateTable('payment_records')
              .set({ status: newStatus })
              .where('stripe_payment_intent_id', '=', intentId)
              .execute();

            if (record.referenceType === 'donation' && record.referenceId) {
              await trx
                .updateTable('donations')
                .set({ status: donationStatus } as any)
                .where('id', '=', record.referenceId)
                .where('organization_id', '=', record.organizationId)
                .execute();
            }
          });

          if (record.referenceType === 'donation' && record.referenceId) {
            eventBus
              .publish(DomainEvents.DONATION_DISPUTE_CLOSED, {
                donationId: record.referenceId,
                organizationId: record.organizationId,
                disputeId: dispute.id,
                outcome: dispute.status,
              })
              .catch((err) => logger.warn({ err }, 'Event publish failed'));
          }
        }
      }

      logger.info({ disputeId: dispute.id, status: dispute.status }, 'Stripe dispute closed');
      break;
    }

    default:
      logger.debug({ eventType: event.type }, 'Unhandled webhook event type');
  }
}

async function handlePublicDonationCreation(
  intent: Stripe.PaymentIntent
): Promise<string | undefined> {
  const { organizationId, campaignId, donationRef } = intent.metadata;
  if (!organizationId || !donationRef) return undefined;

  // Get donor info from payment_records metadata (not stored in Stripe metadata)
  const record = await paymentRepository.findByIntentId(intent.id);
  const donorEmail = record?.metadata?.donorEmail as string | undefined;
  const donorName = record?.metadata?.donorName as string | undefined;
  const originalAmountCents = record?.metadata?.originalAmountCents as number | undefined;
  const donationAmountCents = originalAmountCents ?? intent.amount;

  // Create contact + donation + update totals atomically
  const donation = await withTransaction(async (trx) => {
    // Find or create contact if we have an email
    let contactId: string | null = null;
    if (donorEmail) {
      const existing = await trx
        .selectFrom('contacts')
        .select('id')
        .where('organization_id', '=', organizationId)
        .where('email', '=', donorEmail)
        .executeTakeFirst();

      if (existing) {
        contactId = existing.id;
      } else {
        const nameParts = donorName?.split(' ') ?? [];
        const firstName = nameParts[0] ?? 'Anonymous';
        const lastName = nameParts.slice(1).join(' ') || null;

        const newContact = await trx
          .insertInto('contacts')
          .values({
            organization_id: organizationId,
            email: donorEmail,
            first_name: firstName,
            last_name: lastName,
            donor_status: 'active',
          } as any)
          .returning('id')
          .executeTakeFirst();
        contactId = newContact?.id ?? null;
      }
    }

    // Create the donation row
    const donationRow = await trx
      .insertInto('donations')
      .values({
        organization_id: organizationId,
        campaign_id: campaignId ?? null,
        contact_id: contactId,
        amount: donationAmountCents / 100,
        currency: intent.currency ?? 'usd',
        status: 'completed',
        payment_method: 'card',
        stripe_payment_intent_id: intent.id,
        donor_email: donorEmail ?? null,
        donor_name: donorName ?? null,
        date: new Date(),
      } as any)
      .returningAll()
      .executeTakeFirstOrThrow();

    // Link the payment_record to the new donation
    if (record) {
      await trx
        .updateTable('payment_records')
        .set({ reference_id: donationRow.id } as any)
        .where('id', '=', record.id)
        .execute();
    }

    // Update campaign raised amount
    if (campaignId) {
      await trx
        .updateTable('campaigns')
        .set((eb: any) => ({
          raised_amount: eb('raised_amount', '+', donationAmountCents / 100),
        }))
        .where('id', '=', campaignId)
        .where('organization_id', '=', organizationId)
        .execute();
    }

    // Update contact donor stats
    if (contactId) {
      await trx
        .updateTable('contacts')
        .set((eb: any) => ({
          total_given: eb('total_given', '+', donationAmountCents / 100),
          total_gifts: eb('total_gifts', '+', 1),
          last_gift_date: new Date(),
          donor_status: 'active',
        }))
        .where('id', '=', contactId)
        .where('organization_id', '=', organizationId)
        .execute();
    }

    return donationRow;
  });

  // Invalidate caches so dashboard/campaign pages reflect new data
  await Promise.all([
    cache.deletePattern(`donations:list:${organizationId}:*`),
    cache.deletePattern(`campaigns:list:${organizationId}:*`),
    cache.deletePattern(`contacts:list:${organizationId}:*`),
    cache.deletePattern(`dashboard:stats:${organizationId}*`),
  ]).catch((err) => logger.warn({ err }, 'Cache invalidation failed'));

  logger.info(
    {
      donationId: donation.id,
      intentId: intent.id,
      campaignId,
      contactId: (donation as any).contactId ?? (donation as any).contact_id,
    },
    'Public donation record created from webhook'
  );

  return donation.id;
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

  if (!toEmail) {
    logger.warn(
      { donationId, organizationId },
      'Skipping donation receipt — no email address on file'
    );
    return;
  }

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
