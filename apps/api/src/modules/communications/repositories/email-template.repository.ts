import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { CreateTemplateDto, UpdateTemplateDto, TemplateFiltersDto } from '../validation.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class EmailTemplateRepository {
  async findPaginated(
    organizationId: string,
    filters: TemplateFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const applyFilters = (qb: any) => {
      let q = qb.where('organization_id', '=', organizationId);
      if (filters.category) q = q.where('category', '=', filters.category);
      if (filters.search) {
        q = q.where(
          sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))`,
          '@@',
          sql`plainto_tsquery('english', ${filters.search})`
        );
      }
      return q;
    };

    const countResult = await applyFilters(db.selectFrom('email_templates'))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await applyFilters(db.selectFrom('email_templates'))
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
      .selectFrom('email_templates')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async create(data: CreateTemplateDto & { organization_id: string; created_by: string }): Promise<any> {
    return db
      .insertInto('email_templates')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: string, data: Partial<UpdateTemplateDto> & Record<string, any>): Promise<any | null> {
    const result = await db
      .updateTable('email_templates')
      .set({ ...data, updated_at: new Date() } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async delete(id: string): Promise<boolean> {
    const result = await db
      .deleteFrom('email_templates')
      .where('id', '=', id)
      .executeTakeFirst();
    return (result?.numDeletedRows ?? 0n) > 0n;
  }

  async incrementUsageCount(id: string): Promise<void> {
    await db
      .updateTable('email_templates')
      .set((eb: any) => ({ usage_count: eb('usage_count', '+', 1) }))
      .where('id', '=', id)
      .execute();
  }
}

export const emailTemplateRepository = new EmailTemplateRepository();
