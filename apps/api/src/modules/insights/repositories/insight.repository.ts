import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { InsightFilters } from '../types.js';

export class InsightRepository {
  async findPaginated(organizationId: string, filters: InsightFilters) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const applyFilters = (qb: any) => {
      let q = qb.where('organization_id', '=', organizationId);

      if (filters.type) {
        q = q.where('type', '=', filters.type);
      }
      if (filters.severity) {
        q = q.where('severity', '=', filters.severity);
      }
      if (filters.isRead !== undefined) {
        q = q.where('is_read', '=', filters.isRead);
      }
      if (filters.isDismissed !== undefined) {
        q = q.where('is_dismissed', '=', filters.isDismissed);
      }

      return q;
    };

    const countResult = await applyFilters(db.selectFrom('ai_insights' as any))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await applyFilters(db.selectFrom('ai_insights' as any))
      .selectAll()
      .orderBy(sql`is_read ASC, created_at DESC`)
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  }

  async findById(id: string) {
    const result = await (db.selectFrom('ai_insights' as any) as any)
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async create(data: {
    organization_id: string;
    type: string;
    title: string;
    summary: string;
    details?: Record<string, any>;
    severity?: string;
    entity_type?: string | null;
    entity_id?: string | null;
    expires_at?: string | null;
  }) {
    const result = await (db.insertInto('ai_insights' as any) as any)
      .values({
        organization_id: data.organization_id,
        type: data.type,
        title: data.title,
        summary: data.summary,
        details: JSON.stringify(data.details ?? {}),
        severity: data.severity ?? 'info',
        entity_type: data.entity_type ?? null,
        entity_id: data.entity_id ?? null,
        expires_at: data.expires_at ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async markRead(id: string) {
    const result = await (db.updateTable('ai_insights' as any) as any)
      .set({ is_read: true })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async markDismissed(id: string) {
    const result = await (db.updateTable('ai_insights' as any) as any)
      .set({ is_dismissed: true })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async markActionTaken(id: string) {
    const result = await (db.updateTable('ai_insights' as any) as any)
      .set({ action_taken: true })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async countUnread(organizationId: string): Promise<number> {
    const result = await (db.selectFrom('ai_insights' as any) as any)
      .where('organization_id', '=', organizationId)
      .where('is_read', '=', false)
      .where('is_dismissed', '=', false)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    return Number(result?.count ?? 0);
  }
}

export const insightRepository = new InsightRepository();
