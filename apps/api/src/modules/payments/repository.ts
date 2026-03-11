import { db } from '../../infrastructure/database/kysely.js';
import type { PaymentRecord, StripeAccount, Subscription } from './types.js';

// ── Payment Records ──────────────────────────────────────────────────────────

export const paymentRepository = {
  async create(data: {
    organizationId: string;
    referenceType: string;
    referenceId?: string;
    stripePaymentIntentId?: string;
    stripeCustomerId?: string;
    stripeAccountId?: string;
    amountCents: number;
    currency?: string;
    platformFeeCents?: number;
    status?: string;
    metadata?: Record<string, any>;
  }): Promise<PaymentRecord> {
    const row = await db
      .insertInto('payment_records')
      .values({
        organization_id: data.organizationId,
        reference_type: data.referenceType,
        reference_id: data.referenceId ?? null,
        stripe_payment_intent_id: data.stripePaymentIntentId ?? null,
        stripe_customer_id: data.stripeCustomerId ?? null,
        stripe_account_id: data.stripeAccountId ?? null,
        amount_cents: data.amountCents,
        currency: data.currency ?? 'usd',
        platform_fee_cents: data.platformFeeCents ?? null,
        status: data.status ?? 'pending',
        metadata: (data.metadata ?? {}) as any,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapPaymentRecord(row);
  },

  async findByIntentId(stripePaymentIntentId: string): Promise<PaymentRecord | null> {
    const row = await db
      .selectFrom('payment_records')
      .selectAll()
      .where('stripe_payment_intent_id', '=', stripePaymentIntentId)
      .executeTakeFirst();
    return row ? mapPaymentRecord(row) : null;
  },

  async findById(id: string, organizationId: string): Promise<PaymentRecord | null> {
    const row = await db
      .selectFrom('payment_records')
      .selectAll()
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    return row ? mapPaymentRecord(row) : null;
  },

  async listByOrg(
    organizationId: string,
    limit = 20,
    offset = 0
  ): Promise<{ data: PaymentRecord[]; total: number }> {
    const [rows, countRow] = await Promise.all([
      db
        .selectFrom('payment_records')
        .selectAll()
        .where('organization_id', '=', organizationId)
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      db
        .selectFrom('payment_records')
        .select(db.fn.countAll<string>().as('total'))
        .where('organization_id', '=', organizationId)
        .executeTakeFirstOrThrow(),
    ]);
    return { data: rows.map(mapPaymentRecord), total: Number(countRow.total) };
  },

  async updateStatus(
    stripePaymentIntentId: string,
    status: string,
    updates: {
      stripeChargeId?: string;
      failureCode?: string;
      failureMessage?: string;
    } = {}
  ): Promise<void> {
    await db
      .updateTable('payment_records')
      .set({
        status,
        ...(updates.stripeChargeId ? { stripe_charge_id: updates.stripeChargeId } : {}),
        ...(updates.failureCode ? { failure_code: updates.failureCode } : {}),
        ...(updates.failureMessage ? { failure_message: updates.failureMessage } : {}),
      })
      .where('stripe_payment_intent_id', '=', stripePaymentIntentId)
      .execute();
  },

  async markSucceeded(stripePaymentIntentId: string): Promise<void> {
    await db
      .updateTable('payment_records')
      .set({ status: 'succeeded' })
      .where('stripe_payment_intent_id', '=', stripePaymentIntentId)
      .execute();
  },

  async markRefunded(
    id: string,
    organizationId: string,
    refundAmountCents: number,
    stripeRefundId: string,
    originalAmountCents: number
  ): Promise<void> {
    await db
      .updateTable('payment_records')
      .set({
        status: refundAmountCents >= originalAmountCents ? 'refunded' : 'partially_refunded',
        refunded_at: new Date(),
        refund_amount_cents: refundAmountCents,
        stripe_refund_id: stripeRefundId,
      })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .execute();
  },
};

// ── Stripe Accounts ──────────────────────────────────────────────────────────

export const stripeAccountRepository = {
  async upsert(data: {
    organizationId: string;
    stripeAccountId: string;
    chargesEnabled?: boolean;
    payoutsEnabled?: boolean;
    onboardingComplete?: boolean;
    detailsSubmitted?: boolean;
  }): Promise<StripeAccount> {
    const row = await db
      .insertInto('stripe_accounts')
      .values({
        organization_id: data.organizationId,
        stripe_account_id: data.stripeAccountId,
        charges_enabled: data.chargesEnabled ?? false,
        payouts_enabled: data.payoutsEnabled ?? false,
        onboarding_complete: data.onboardingComplete ?? false,
        details_submitted: data.detailsSubmitted ?? false,
      })
      .onConflict((oc) =>
        oc.column('organization_id').doUpdateSet({
          charges_enabled: data.chargesEnabled ?? false,
          payouts_enabled: data.payoutsEnabled ?? false,
          onboarding_complete: data.onboardingComplete ?? false,
          details_submitted: data.detailsSubmitted ?? false,
        })
      )
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapStripeAccount(row);
  },

  async findByOrg(organizationId: string): Promise<StripeAccount | null> {
    const row = await db
      .selectFrom('stripe_accounts')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    return row ? mapStripeAccount(row) : null;
  },

  async findByStripeId(stripeAccountId: string): Promise<StripeAccount | null> {
    const row = await db
      .selectFrom('stripe_accounts')
      .selectAll()
      .where('stripe_account_id', '=', stripeAccountId)
      .executeTakeFirst();
    return row ? mapStripeAccount(row) : null;
  },

  async updateCapabilities(
    stripeAccountId: string,
    updates: {
      chargesEnabled: boolean;
      payoutsEnabled: boolean;
      detailsSubmitted: boolean;
      onboardingComplete: boolean;
    }
  ): Promise<void> {
    await db
      .updateTable('stripe_accounts')
      .set({
        charges_enabled: updates.chargesEnabled,
        payouts_enabled: updates.payoutsEnabled,
        details_submitted: updates.detailsSubmitted,
        onboarding_complete: updates.onboardingComplete,
      })
      .where('stripe_account_id', '=', stripeAccountId)
      .execute();
  },
};

// ── Subscriptions ────────────────────────────────────────────────────────────

export const subscriptionRepository = {
  async upsert(data: {
    organizationId: string;
    stripeCustomerId: string;
    stripeSubscriptionId?: string;
    plan?: string;
    status?: string;
    currentPeriodStart?: Date;
    currentPeriodEnd?: Date;
    trialEndsAt?: Date;
    cancelAtPeriodEnd?: boolean;
    canceledAt?: Date;
  }): Promise<Subscription> {
    const row = await db
      .insertInto('subscriptions')
      .values({
        organization_id: data.organizationId,
        stripe_customer_id: data.stripeCustomerId,
        stripe_subscription_id: data.stripeSubscriptionId ?? null,
        plan: data.plan ?? 'free',
        status: data.status ?? 'active',
        current_period_start: data.currentPeriodStart ?? null,
        current_period_end: data.currentPeriodEnd ?? null,
        trial_ends_at: data.trialEndsAt ?? null,
        cancel_at_period_end: data.cancelAtPeriodEnd ?? false,
        canceled_at: data.canceledAt ?? null,
      })
      .onConflict((oc) =>
        oc.column('organization_id').doUpdateSet({
          stripe_subscription_id: data.stripeSubscriptionId ?? null,
          plan: data.plan ?? 'free',
          status: data.status ?? 'active',
          current_period_start: data.currentPeriodStart ?? null,
          current_period_end: data.currentPeriodEnd ?? null,
          trial_ends_at: data.trialEndsAt ?? null,
          cancel_at_period_end: data.cancelAtPeriodEnd ?? false,
          canceled_at: data.canceledAt ?? null,
        })
      )
      .returningAll()
      .executeTakeFirstOrThrow();
    return mapSubscription(row);
  },

  async findByOrg(organizationId: string): Promise<Subscription | null> {
    const row = await db
      .selectFrom('subscriptions')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    return row ? mapSubscription(row) : null;
  },

  async findByStripeSubscriptionId(stripeSubscriptionId: string): Promise<Subscription | null> {
    const row = await db
      .selectFrom('subscriptions')
      .selectAll()
      .where('stripe_subscription_id', '=', stripeSubscriptionId)
      .executeTakeFirst();
    return row ? mapSubscription(row) : null;
  },
};

// ── Webhook Event Log ────────────────────────────────────────────────────────

export const webhookEventRepository = {
  async isProcessed(stripeEventId: string): Promise<boolean> {
    const row = await db
      .selectFrom('stripe_webhook_events')
      .select('id')
      .where('stripe_event_id', '=', stripeEventId)
      .executeTakeFirst();
    return !!row;
  },

  async record(data: {
    stripeEventId: string;
    eventType: string;
    livemode: boolean;
    payload: Record<string, any>;
  }): Promise<void> {
    await db
      .insertInto('stripe_webhook_events')
      .values({
        stripe_event_id: data.stripeEventId,
        event_type: data.eventType,
        livemode: data.livemode,
        payload: data.payload as any,
      })
      .onConflict((oc) => oc.column('stripe_event_id').doNothing())
      .execute();
  },
};

// ── Mappers ──────────────────────────────────────────────────────────────────

function mapPaymentRecord(row: any): PaymentRecord {
  return {
    id: row.id,
    organizationId: row.organizationId,
    referenceType: row.referenceType,
    referenceId: row.referenceId,
    stripePaymentIntentId: row.stripePaymentIntentId,
    stripeChargeId: row.stripeChargeId,
    stripeCustomerId: row.stripeCustomerId,
    stripeAccountId: row.stripeAccountId,
    amountCents: row.amountCents,
    currency: row.currency,
    platformFeeCents: row.platformFeeCents,
    status: row.status,
    failureCode: row.failureCode,
    failureMessage: row.failureMessage,
    refundedAt: row.refundedAt,
    refundAmountCents: row.refundAmountCents,
    stripeRefundId: row.stripeRefundId,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapStripeAccount(row: any): StripeAccount {
  return {
    id: row.id,
    organizationId: row.organizationId,
    stripeAccountId: row.stripeAccountId,
    accessMode: row.accessMode,
    chargesEnabled: row.chargesEnabled,
    payoutsEnabled: row.payoutsEnabled,
    onboardingComplete: row.onboardingComplete,
    detailsSubmitted: row.detailsSubmitted,
    metadata: row.metadata ?? {},
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function mapSubscription(row: any): Subscription {
  return {
    id: row.id,
    organizationId: row.organizationId,
    stripeSubscriptionId: row.stripeSubscriptionId,
    stripeCustomerId: row.stripeCustomerId,
    plan: row.plan,
    status: row.status,
    currentPeriodStart: row.currentPeriodStart,
    currentPeriodEnd: row.currentPeriodEnd,
    trialEndsAt: row.trialEndsAt,
    cancelAtPeriodEnd: row.cancelAtPeriodEnd,
    canceledAt: row.canceledAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}
