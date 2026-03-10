import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { MatchRequestFiltersDto } from './validation.js';

export class MatchingGiftRepository {
  async searchCompanies(query: string, limit: number) {
    return db
      .selectFrom('matching_gift_companies')
      .selectAll()
      .where('is_active', '=', true)
      .where(sql`name % ${query}` as any)
      .orderBy(sql`similarity(name, ${query})`, 'desc')
      .limit(limit)
      .execute();
  }

  async getCompanyById(id: string) {
    return db
      .selectFrom('matching_gift_companies')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async listCompanies(page: number, limit: number) {
    const offset = (page - 1) * limit;
    const countResult = await db
      .selectFrom('matching_gift_companies')
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;
    const data = await db
      .selectFrom('matching_gift_companies')
      .selectAll()
      .orderBy('name', 'asc')
      .offset(offset)
      .limit(limit)
      .execute();
    return { data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async createCompany(data: Record<string, any>) {
    return db
      .insertInto('matching_gift_companies')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateCompany(id: string, data: Record<string, any>) {
    return db
      .updateTable('matching_gift_companies')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async findRequests(organizationId: string, filters: MatchRequestFiltersDto) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('matching_gift_requests as m')
      .leftJoin('contacts as c', 'c.id', 'm.contact_id')
      .leftJoin('donations as d', 'd.id', 'm.donation_id')
      .where('m.organization_id', '=', organizationId)
      .where('m.deleted_at', 'is', null);

    if (filters.status) query = query.where('m.status', '=', filters.status);
    if (filters.companyId) query = query.where('m.company_id', '=', filters.companyId);
    if (filters.contactId) query = query.where('m.contact_id', '=', filters.contactId);
    if (filters.donationId) query = query.where('m.donation_id', '=', filters.donationId);
    if (filters.search) {
      query = query.where((eb) =>
        eb.or([
          eb('m.company_name', 'ilike', `%${filters.search}%`),
          eb('c.first_name', 'ilike', `%${filters.search}%`),
          eb('c.last_name', 'ilike', `%${filters.search}%`),
        ])
      );
    }

    const countResult = await (query as any)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await query
      .select([
        'm.id',
        'm.organization_id',
        'm.donation_id',
        'm.contact_id',
        'm.company_id',
        'm.company_name',
        'm.donor_email',
        'm.status',
        'm.estimated_amount',
        'm.received_amount',
        'm.matched_donation_id',
        'm.submitted_at',
        'm.approved_at',
        'm.received_at',
        'm.denied_at',
        'm.denied_reason',
        'm.notes',
        'm.created_at',
        'm.updated_at',
        'c.first_name',
        'c.last_name',
        'c.email',
        'd.amount as donation_amount',
        'd.date as donation_date',
      ] as any)
      .orderBy('m.created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return { data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getRequestById(organizationId: string, id: string) {
    return db
      .selectFrom('matching_gift_requests as m')
      .leftJoin('contacts as c', 'c.id', 'm.contact_id')
      .leftJoin('donations as d', 'd.id', 'm.donation_id')
      .leftJoin('matching_gift_companies as comp', 'comp.id', 'm.company_id')
      .selectAll('m')
      .select([
        'c.first_name',
        'c.last_name',
        'c.email',
        'd.amount as donation_amount',
        'd.date as donation_date',
        'comp.match_ratio',
        'comp.max_amount',
        'comp.eligibility_notes',
        'comp.submission_url',
      ] as any)
      .where('m.id', '=', id)
      .where('m.organization_id', '=', organizationId)
      .where('m.deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async getRequestByDonationId(organizationId: string, donationId: string) {
    return db
      .selectFrom('matching_gift_requests')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('donation_id', '=', donationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async createRequest(data: Record<string, any>) {
    return db
      .insertInto('matching_gift_requests')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateRequest(id: string, data: Record<string, any>) {
    return db
      .updateTable('matching_gift_requests')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async getStats(organizationId: string) {
    const result = await db
      .selectFrom('matching_gift_requests')
      .select([
        sql<number>`count(*) filter (where status = 'pending')::int`.as('total_pending'),
        sql<number>`coalesce(sum(estimated_amount) filter (where status in ('pending','submitted','approved')), 0)`.as(
          'total_pending_amount'
        ),
        sql<number>`count(*) filter (where status = 'received')::int`.as('total_received'),
        sql<number>`coalesce(sum(received_amount) filter (where status = 'received'), 0)`.as(
          'total_received_amount'
        ),
        sql<number>`coalesce(sum(estimated_amount), 0)`.as('total_estimated_amount'),
      ] as any)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    const topCompanies = await db
      .selectFrom('matching_gift_requests')
      .select([
        'company_name',
        sql<number>`count(*)::int`.as('request_count'),
        sql<number>`coalesce(sum(received_amount) filter (where status = 'received'), 0)`.as(
          'total_received'
        ),
      ] as any)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .groupBy('company_name')
      .orderBy(sql`count(*)`, 'desc')
      .limit(10)
      .execute();

    return { ...result, topCompanies };
  }
}

export const matchingGiftRepository = new MatchingGiftRepository();
