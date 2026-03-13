import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { RecurringDonationFiltersDto } from './validation.js';

export class RecurringDonationRepository {
  async findPaginated(organizationId: string, filters: RecurringDonationFiltersDto) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('recurring_donation_subscriptions as r')
      .leftJoin('contacts as c', 'c.id', 'r.contact_id')
      .leftJoin('campaigns as camp', 'camp.id' as any, 'r.campaign_id' as any)
      .where('r.organization_id', '=', organizationId);

    if (filters.status) {
      query = query.where('r.status', '=', filters.status);
    }
    if (filters.frequency) {
      query = query.where('r.frequency', '=', filters.frequency);
    }
    if (filters.dunningStage) {
      query = query.where('r.dunning_stage', '=', filters.dunningStage);
    }
    if (filters.search) {
      query = query.where((eb) =>
        eb.or([
          eb('r.donor_email' as any, 'ilike', `%${filters.search}%`),
          eb('r.donor_name' as any, 'ilike', `%${filters.search}%`),
          eb('c.email', 'ilike', `%${filters.search}%`),
        ])
      );
    }

    const countResult = await (query as any)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await query
      .select([
        'r.id',
        'r.organization_id',
        'r.contact_id',
        'r.campaign_id',
        'r.stripe_subscription_id',
        'r.amount_cents',
        'r.currency',
        'r.frequency',
        'r.status',
        'r.next_billing_date',
        'r.retry_count',
        'r.dunning_stage',
        'r.dunning_started_at',
        'r.donor_email',
        'r.donor_name',
        'r.total_collected_cents',
        'r.total_payments',
        'r.paused_at',
        'r.cancel_at_period_end',
        'r.canceled_at',
        'r.created_at',
        'r.updated_at',
        'c.first_name',
        'c.last_name',
        'c.email',
        'camp.name as campaign_name',
      ] as any)
      .orderBy('r.created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return {
      data,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(organizationId: string, id: string) {
    return db
      .selectFrom('recurring_donation_subscriptions as r')
      .leftJoin('contacts as c', 'c.id', 'r.contact_id')
      .leftJoin('campaigns as camp', 'camp.id' as any, 'r.campaign_id' as any)
      .selectAll('r')
      .select(['c.first_name', 'c.last_name', 'c.email', 'camp.name as campaign_name'] as any)
      .where('r.id', '=', id)
      .where('r.organization_id', '=', organizationId)
      .executeTakeFirst();
  }

  async findByStripeSubscriptionId(stripeSubId: string, organizationId?: string) {
    let query = db
      .selectFrom('recurring_donation_subscriptions')
      .selectAll()
      .where('stripe_subscription_id', '=', stripeSubId);
    if (organizationId) {
      query = query.where('organization_id', '=', organizationId);
    }
    return query.executeTakeFirst();
  }

  async findByPortalTokenHash(tokenHash: string) {
    return db
      .selectFrom('recurring_donation_subscriptions as r')
      .leftJoin('contacts as c', 'c.id', 'r.contact_id')
      .selectAll('r')
      .select(['c.first_name', 'c.last_name', 'c.email'] as any)
      .where('r.portal_token_hash', '=', tokenHash)
      .where('r.portal_token_expires_at', '>', new Date())
      .executeTakeFirst();
  }

  async create(data: Record<string, any>) {
    return db
      .insertInto('recurring_donation_subscriptions')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: string, data: Record<string, any>, organizationId?: string) {
    let query = db
      .updateTable('recurring_donation_subscriptions')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id);
    if (organizationId) {
      query = query.where('organization_id', '=', organizationId);
    }
    return query.returningAll().executeTakeFirst();
  }

  async getMetrics(organizationId: string) {
    const result = await db
      .selectFrom('recurring_donation_subscriptions')
      .select([
        sql<number>`count(*) filter (where status = 'active')::int`.as('active_count'),
        sql<number>`coalesce(sum(amount_cents) filter (where status = 'active'), 0)::int`.as(
          'active_mrr'
        ),
        sql<number>`count(*) filter (where status = 'past_due')::int`.as('past_due_count'),
        sql<number>`coalesce(sum(amount_cents) filter (where status = 'past_due'), 0)::int`.as(
          'past_due_amount'
        ),
        sql<number>`count(*) filter (where status = 'paused')::int`.as('paused_count'),
        sql<number>`count(*) filter (where status = 'canceled' and canceled_at > now() - interval '30 days')::int`.as(
          'canceled_last_30'
        ),
        sql<number>`count(*) filter (where created_at < now() - interval '30 days')::int`.as(
          'active_30_ago'
        ),
      ] as any)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();

    return result;
  }

  async getDunningEvents(subscriptionId: string) {
    return db
      .selectFrom('dunning_events')
      .selectAll()
      .where('recurring_subscription_id' as any, '=', subscriptionId)
      .orderBy('created_at', 'desc')
      .execute();
  }

  async createDunningEvent(data: Record<string, any>) {
    return db
      .insertInto('dunning_events')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }
}

export const recurringDonationRepository = new RecurringDonationRepository();
