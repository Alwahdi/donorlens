import { db, withTransaction } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { PledgeFiltersDto } from './validation.js';

export class PledgeRepository {
  async findPaginated(organizationId: string, filters: PledgeFiltersDto) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('pledges as p')
      .leftJoin('contacts as c', 'c.id', 'p.contact_id')
      .leftJoin('campaigns as camp', 'camp.id', 'p.campaign_id')
      .where('p.organization_id', '=', organizationId)
      .where('p.deleted_at', 'is', null);

    if (filters.search) {
      query = query.where((eb) =>
        eb.or([
          eb('c.first_name', 'ilike', `%${filters.search}%`),
          eb('c.last_name', 'ilike', `%${filters.search}%`),
        ])
      );
    }
    if (filters.contactId) query = query.where('p.contact_id', '=', filters.contactId);
    if (filters.campaignId) query = query.where('p.campaign_id', '=', filters.campaignId);
    if (filters.status) query = query.where('p.status', '=', filters.status);
    if (filters.schedule) query = query.where('p.schedule', '=', filters.schedule);

    const countResult = await (query as any)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await query
      .select([
        'p.id',
        'p.organization_id',
        'p.contact_id',
        'p.campaign_id',
        'p.total_amount',
        'p.paid_amount',
        'p.currency',
        'p.status',
        'p.schedule',
        'p.start_date',
        'p.end_date',
        'p.notes',
        'p.reminder_days_before',
        'p.created_at',
        'p.updated_at',
        'c.first_name',
        'c.last_name',
        'c.email',
        'camp.name as campaign_name',
        sql<number>`case when p.total_amount > 0 then round((p.paid_amount / p.total_amount * 100)::numeric, 1) else 0 end`.as(
          'fulfillment_pct'
        ),
      ] as any)
      .orderBy('p.created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return { data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async findWithInstallments(organizationId: string, id: string) {
    const pledge = await db
      .selectFrom('pledges as p')
      .leftJoin('contacts as c', 'c.id', 'p.contact_id')
      .leftJoin('campaigns as camp', 'camp.id', 'p.campaign_id')
      .selectAll('p')
      .select(['c.first_name', 'c.last_name', 'c.email', 'camp.name as campaign_name'] as any)
      .where('p.id', '=', id)
      .where('p.organization_id', '=', organizationId)
      .where('p.deleted_at', 'is', null)
      .executeTakeFirst();

    if (!pledge) return null;

    const installments = await db
      .selectFrom('pledge_installments')
      .selectAll()
      .where('pledge_id', '=', id)
      .orderBy('due_date', 'asc')
      .execute();

    return { ...pledge, installments };
  }

  async create(data: Record<string, any>) {
    return db
      .insertInto('pledges')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createInstallments(installments: Record<string, any>[]) {
    if (!installments.length) return [];
    return db
      .insertInto('pledge_installments')
      .values(installments as any)
      .returningAll()
      .execute();
  }

  async update(id: string, organizationId: string, data: Record<string, any>) {
    return db
      .updateTable('pledges')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  async softDelete(id: string, organizationId: string, userId?: string) {
    return db
      .updateTable('pledges')
      .set({ deleted_at: new Date(), updated_by: userId })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async getInstallment(installmentId: string, organizationId: string) {
    return db
      .selectFrom('pledge_installments')
      .selectAll()
      .where('id', '=', installmentId)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
  }

  async updateInstallment(id: string, data: Record<string, any>) {
    return db
      .updateTable('pledge_installments')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async updatePendingInstallments(pledgeId: string, status: string) {
    await db
      .updateTable('pledge_installments')
      .set({ status, updated_at: new Date() })
      .where('pledge_id', '=', pledgeId)
      .where('status', '=', 'pending')
      .execute();
  }

  async recalcPaidAmount(pledgeId: string) {
    const result = await db
      .selectFrom('pledge_installments')
      .select(sql<number>`coalesce(sum(paid_amount), 0)`.as('total_paid'))
      .where('pledge_id', '=', pledgeId)
      .executeTakeFirst();
    const totalPaid = Number((result as any)?.totalPaid ?? (result as any)?.total_paid ?? 0);
    await db
      .updateTable('pledges')
      .set({ paid_amount: totalPaid, updated_at: new Date() })
      .where('id', '=', pledgeId)
      .execute();
    return totalPaid;
  }

  async findByPortalTokenHash(tokenHash: string) {
    const pledge = await db
      .selectFrom('pledges as p')
      .leftJoin('contacts as c', 'c.id', 'p.contact_id')
      .leftJoin('campaigns as camp', 'camp.id', 'p.campaign_id')
      .selectAll('p')
      .select(['c.first_name', 'c.last_name', 'c.email', 'camp.name as campaign_name'] as any)
      .select(
        sql<number>`case when p.total_amount > 0 then round((p.paid_amount / p.total_amount * 100)::numeric, 1) else 0 end`.as(
          'fulfillment_pct'
        )
      )
      .where('p.portal_token_hash', '=', tokenHash)
      .where('p.portal_token_expires_at', '>', new Date())
      .where('p.deleted_at', 'is', null)
      .executeTakeFirst();

    if (!pledge) return null;

    const installments = await db
      .selectFrom('pledge_installments')
      .selectAll()
      .where('pledge_id', '=', (pledge as any).id)
      .orderBy('due_date', 'asc')
      .execute();

    return { ...pledge, installments };
  }

  async getStats(organizationId: string) {
    const result = await db
      .selectFrom('pledges')
      .select([
        sql<number>`coalesce(sum(total_amount) filter (where status = 'active'), 0)`.as(
          'total_pledged_active'
        ),
        sql<number>`coalesce(sum(paid_amount), 0)`.as('total_received'),
        sql<number>`count(*) filter (where status = 'overdue')::int`.as('overdue_count'),
        sql<number>`coalesce(sum(total_amount - paid_amount) filter (where status = 'overdue'), 0)`.as(
          'overdue_amount'
        ),
        sql<number>`count(*) filter (where status = 'active')::int`.as('active_count'),
        sql<number>`count(*) filter (where status = 'fulfilled')::int`.as('fulfilled_count'),
        sql<number>`count(*) filter (where status = 'cancelled')::int`.as('cancelled_count'),
        sql<number>`count(*) filter (where status = 'written_off')::int`.as('written_off_count'),
      ] as any)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    return result;
  }

  async getReportByCampaign(organizationId: string) {
    return db
      .selectFrom('pledges as p')
      .leftJoin('campaigns as c', 'c.id', 'p.campaign_id')
      .select([
        'p.campaign_id',
        'c.name as campaign_name',
        sql<number>`coalesce(sum(p.total_amount), 0)`.as('total_pledged'),
        sql<number>`coalesce(sum(p.paid_amount), 0)`.as('total_received'),
        sql<number>`count(*)::int`.as('pledge_count'),
      ] as any)
      .where('p.organization_id', '=', organizationId)
      .where('p.deleted_at', 'is', null)
      .groupBy(['p.campaign_id', 'c.name'])
      .execute();
  }
}

export const pledgeRepository = new PledgeRepository();
