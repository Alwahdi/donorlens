import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';
import type { SuppressionReason, SuppressionEntry, SuppressionStats } from '../types.js';

interface SuppressionFilters {
  page: number;
  limit: number;
  reason?: SuppressionReason;
  search?: string;
}

export class SuppressionRepository {
  async findPaginated(
    organizationId: string,
    filters: SuppressionFilters
  ): Promise<PaginationResult<SuppressionEntry>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const applyFilters = (qb: any) => {
      let q = qb.where('organization_id', '=', organizationId);
      if (filters.reason) q = q.where('reason', '=', filters.reason);
      if (filters.search) q = q.where('email', 'ilike', `%${filters.search}%`);
      return q;
    };

    const countResult = await applyFilters(db.selectFrom('email_suppression_list' as any))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);

    const data = await applyFilters(db.selectFrom('email_suppression_list' as any))
      .selectAll()
      .orderBy('suppressed_at', 'desc')
      .limit(limit)
      .offset(offset)
      .execute();

    return {
      data: data as any,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
        hasNext: page * limit < total,
        hasPrev: page > 1,
      },
    };
  }

  async findByEmail(organizationId: string, email: string): Promise<SuppressionEntry | null> {
    const result = await db
      .selectFrom('email_suppression_list' as any)
      .where('organization_id', '=', organizationId)
      .where('email', '=', email.toLowerCase())
      .selectAll()
      .executeTakeFirst();
    return (result as any) || null;
  }

  async isSuppressed(organizationId: string, email: string): Promise<boolean> {
    const result = await this.findByEmail(organizationId, email.toLowerCase());
    return result !== null;
  }

  async getSuppressedEmails(organizationId: string): Promise<string[]> {
    const rows = await db
      .selectFrom('email_suppression_list' as any)
      .where('organization_id', '=', organizationId)
      .select('email')
      .execute();
    return rows.map((r: any) => r.email);
  }

  async suppress(
    organizationId: string,
    data: { email: string; reason: SuppressionReason; source?: string }
  ): Promise<SuppressionEntry> {
    const result = await db
      .insertInto('email_suppression_list' as any)
      .values({
        organization_id: organizationId,
        email: data.email.toLowerCase(),
        reason: data.reason,
        source: data.source ?? null,
        bounce_count: 1,
      } as any)
      .onConflict((oc: any) =>
        oc.columns(['organization_id', 'email']).doUpdateSet({
          reason: data.reason,
          bounce_count: sql`email_suppression_list.bounce_count + 1`,
          source: data.source ?? sql`email_suppression_list.source`,
          suppressed_at: sql`NOW()`,
        } as any)
      )
      .returningAll()
      .executeTakeFirstOrThrow();
    return result as any;
  }

  async unsuppress(organizationId: string, email: string): Promise<boolean> {
    const result = await db
      .deleteFrom('email_suppression_list' as any)
      .where('organization_id', '=', organizationId)
      .where('email', '=', email.toLowerCase())
      .executeTakeFirst();
    return (result?.numDeletedRows ?? 0) > 0;
  }

  async bulkUnsuppress(organizationId: string, emails: string[]): Promise<number> {
    if (emails.length === 0) return 0;
    const lowered = emails.map((e) => e.toLowerCase());
    const result = await db
      .deleteFrom('email_suppression_list' as any)
      .where('organization_id', '=', organizationId)
      .where('email', 'in', lowered)
      .executeTakeFirst();
    return Number(result?.numDeletedRows ?? 0);
  }

  async countByReason(organizationId: string): Promise<SuppressionStats> {
    const rows = await db
      .selectFrom('email_suppression_list' as any)
      .where('organization_id', '=', organizationId)
      .select(['reason', (eb: any) => eb.fn.countAll().as('count')])
      .groupBy('reason')
      .execute();

    const stats: SuppressionStats = {
      hardBounce: 0,
      softBounce: 0,
      spamComplaint: 0,
      manual: 0,
      unsubscribe: 0,
      total: 0,
    };

    for (const row of rows as any[]) {
      const count = Number(row.count);
      switch (row.reason) {
        case 'hard_bounce': stats.hardBounce = count; break;
        case 'soft_bounce': stats.softBounce = count; break;
        case 'spam_complaint': stats.spamComplaint = count; break;
        case 'manual': stats.manual = count; break;
        case 'unsubscribe': stats.unsubscribe = count; break;
      }
      stats.total += count;
    }

    return stats;
  }

  async incrementBounceCount(organizationId: string, email: string): Promise<number> {
    const existing = await this.findByEmail(organizationId, email.toLowerCase());
    if (!existing) return 0;
    const newCount = (existing.bounceCount ?? (existing as any).bounce_count ?? 0) + 1;
    await db
      .updateTable('email_suppression_list' as any)
      .set({ bounce_count: newCount } as any)
      .where('organization_id', '=', organizationId)
      .where('email', '=', email.toLowerCase())
      .execute();
    return newCount;
  }
}

export const suppressionRepository = new SuppressionRepository();
