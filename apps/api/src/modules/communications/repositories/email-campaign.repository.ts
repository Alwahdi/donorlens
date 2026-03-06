import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { CampaignFiltersDto, CreateCampaignDto, UpdateCampaignDto } from '../validation.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class EmailCampaignRepository {
  async findPaginated(
    organizationId: string,
    filters: CampaignFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const applyFilters = (qb: any) => {
      let q = qb
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null);
      if (filters.status) q = q.where('status', '=', filters.status);
      if (filters.search) {
        q = q.where(
          sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(subject, ''))`,
          '@@',
          sql`plainto_tsquery('english', ${filters.search})`
        );
      }
      return q;
    };

    const countResult = await applyFilters(db.selectFrom('email_campaigns'))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await applyFilters(db.selectFrom('email_campaigns'))
      .selectAll()
      .orderBy('created_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data,
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('email_campaigns')
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async create(data: CreateCampaignDto & { organization_id: string; created_by: string }): Promise<any> {
    const result = await db
      .insertInto('email_campaigns')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
    return result;
  }

  async update(id: string, data: Partial<UpdateCampaignDto> & Record<string, any>): Promise<any | null> {
    const result = await db
      .updateTable('email_campaigns')
      .set({ ...data, updated_at: new Date() } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async updateStats(
    id: string,
    stats: { sent_count?: number; open_count?: number; click_count?: number; bounce_count?: number; unsubscribe_count?: number }
  ): Promise<void> {
    await db
      .updateTable('email_campaigns')
      .set({ ...stats, updated_at: new Date() } as any)
      .where('id', '=', id)
      .execute();
  }

  async updateProgress(
    id: string,
    stats: { sent_count: number; failed_count: number; delivered_count: number }
  ): Promise<void> {
    await db
      .updateTable('email_campaigns')
      .set({
        sent_count: stats.sent_count,
        failed_count: stats.failed_count,
        delivered_count: stats.delivered_count,
        updated_at: new Date(),
      } as any)
      .where('id', '=', id)
      .execute();
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .updateTable('email_campaigns')
      .set({ deleted_at: new Date(), updated_at: new Date() } as any)
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return (result?.numUpdatedRows ?? 0n) > 0n;
  }
}

export const emailCampaignRepository = new EmailCampaignRepository();
