import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { FormFiltersDto } from './validation.js';

export class FormRepository {
  async findPaginated(organizationId: string, filters: FormFiltersDto) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('forms')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null);

    if (filters.search) {
      query = query.where('name', 'ilike', `%${filters.search}%`);
    }
    if (filters.type) {
      query = query.where('type' as any, '=', filters.type);
    }
    if (filters.status) {
      query = query.where('status', '=', filters.status);
    }

    const countResult = await (query as any)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await query
      .selectAll()
      .orderBy('created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return {
      data,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  }

  async findById(id: string, organizationId?: string) {
    let query = db
      .selectFrom('forms')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null);
    if (organizationId) query = query.where('organization_id', '=', organizationId);
    return query.executeTakeFirst();
  }

  async findBySlug(slug: string) {
    return db
      .selectFrom('forms')
      .selectAll()
      .where('slug', '=', slug)
      .where('status', '=', 'active')
      .where('deleted_at', 'is', null)
      .orderBy('created_at', 'desc')
      .executeTakeFirst();
  }

  async findPublicBySlug(orgSlug: string, formSlug: string) {
    return db
      .selectFrom('forms as f')
      .innerJoin('organizations as o', 'o.id', 'f.organization_id')
      .where('o.slug', '=', orgSlug)
      .where('f.slug', '=', formSlug)
      .where('f.status', '=', 'active')
      .where('f.deleted_at', 'is', null)
      .selectAll('f')
      .executeTakeFirst();
  }

  async create(data: Record<string, any>) {
    return db
      .insertInto('forms')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: string, organizationId: string, data: Record<string, any>) {
    return db
      .updateTable('forms')
      .set({ ...data, updated_at: new Date() } as any)
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
  }

  async softDelete(id: string, organizationId: string, userId?: string) {
    return db
      .updateTable('forms')
      .set({ deleted_at: new Date(), updated_by: userId } as any)
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
  }

  async incrementViewCount(id: string) {
    await db
      .updateTable('forms')
      .set({ view_count: sql`view_count + 1` as any })
      .where('id', '=', id)
      .execute();
  }

  async incrementSubmissionCount(id: string) {
    await db
      .updateTable('forms')
      .set({ submission_count: sql`submission_count + 1` as any })
      .where('id', '=', id)
      .execute();
  }

  async createSubmission(data: Record<string, any>) {
    return db
      .insertInto('form_submissions')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findSubmissions(formId: string, organizationId: string, page: number, limit: number) {
    const offset = (page - 1) * limit;
    const countResult = await db
      .selectFrom('form_submissions')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('form_id', '=', formId)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await db
      .selectFrom('form_submissions')
      .selectAll()
      .where('form_id', '=', formId)
      .where('organization_id', '=', organizationId)
      .orderBy('created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return { data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getAnalytics(formId: string, organizationId: string) {
    const form = await db
      .selectFrom('forms')
      .select(['view_count', 'submission_count'])
      .where('id', '=', formId)
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();

    const revenueResult = await db
      .selectFrom('form_submissions')
      .select([
        sql<number>`coalesce(sum(amount_cents), 0)::int`.as('total_raised'),
        sql<number>`coalesce(avg(amount_cents), 0)::int`.as('avg_donation'),
      ])
      .where('form_id', '=', formId)
      .where('payment_status' as any, '=', 'succeeded')
      .executeTakeFirst();

    const viewCount = (form as any)?.viewCount ?? 0;
    const submissionCount = (form as any)?.submissionCount ?? 0;

    return {
      viewCount,
      submissionCount,
      conversionRate: viewCount > 0 ? Math.round((submissionCount / viewCount) * 10000) / 100 : 0,
      totalRaised: (revenueResult as any)?.totalRaised ?? 0,
      averageDonation: (revenueResult as any)?.avgDonation ?? 0,
    };
  }
}

export const formRepository = new FormRepository();
