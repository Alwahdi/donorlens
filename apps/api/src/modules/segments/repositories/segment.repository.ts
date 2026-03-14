import { sql } from 'kysely';
import { db, withTransaction } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';
import type { SegmentFiltersDto } from '../validation.js';
import type { RuleGroup } from '../types.js';
import { buildSegmentQuery } from '../rule-engine.js';

export class SegmentRepository {
  private readonly database = db;

  async findPaginated(
    organizationId: string,
    filters: SegmentFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const base = () =>
      this.database
        .selectFrom('segments')
        .where('organization_id', '=', organizationId)
        .where('deleted_at', 'is', null);

    const countResult = await base()
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number((countResult as any)?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await base()
      .selectAll()
      .orderBy('created_at', 'desc')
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

  async findById(organizationId: string, id: string): Promise<any | null> {
    const result = await this.database
      .selectFrom('segments')
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async create(data: Record<string, any>): Promise<any> {
    const result = await this.database
      .insertInto('segments')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async update(id: string, organizationId: string, data: Record<string, any>): Promise<any | null> {
    const result = await this.database
      .updateTable('segments')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async softDelete(id: string, organizationId: string): Promise<boolean> {
    const result = await this.database
      .updateTable('segments')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();

    return (result.numUpdatedRows ?? 0n) > 0n;
  }

  async getContactCount(segmentId: string): Promise<number> {
    const result = await this.database
      .selectFrom('segment_members')
      .where('segment_id', '=', segmentId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    return Number((result as any)?.count ?? 0);
  }

  async setMembers(segmentId: string, contactIds: string[]): Promise<void> {
    await withTransaction(async (trx) => {
      await trx.deleteFrom('segment_members').where('segment_id', '=', segmentId).execute();

      if (contactIds.length > 0) {
        const rows = contactIds.map((contactId) => ({
          segment_id: segmentId,
          contact_id: contactId,
        }));

        await trx.insertInto('segment_members').values(rows).execute();
      }
    });
  }

  async getMembers(
    segmentId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<PaginationResult<any>> {
    const offset = (page - 1) * limit;

    const countResult = await this.database
      .selectFrom('segment_members')
      .where('segment_id', '=', segmentId)
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number((countResult as any)?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await this.database
      .selectFrom('segment_members')
      .innerJoin('contacts', 'contacts.id', 'segment_members.contact_id')
      .where('segment_members.segment_id', '=', segmentId)
      .where('contacts.deleted_at', 'is', null)
      .selectAll('contacts')
      .orderBy('segment_members.added_at', 'desc')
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

  async previewRules(
    organizationId: string,
    rules: RuleGroup
  ): Promise<{ count: number; samples: any[] }> {
    const baseQuery = this.database
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null);

    const countQuery = baseQuery
      .where((eb: any) => buildSegmentQuery(eb, rules))
      .select((eb: any) => eb.fn.countAll().as('count'));

    const countResult = await countQuery.executeTakeFirst();
    const count = Number((countResult as any)?.count ?? 0);

    const samples = await baseQuery
      .where((eb: any) => buildSegmentQuery(eb, rules))
      .select(['id', 'first_name', 'last_name', 'email', 'donor_status', 'total_given'])
      .limit(10)
      .execute();

    return { count, samples };
  }

  async getMatchingContactIds(organizationId: string, rules: RuleGroup): Promise<string[]> {
    const results = await this.database
      .selectFrom('contacts')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where((eb: any) => buildSegmentQuery(eb, rules))
      .select('id')
      .execute();

    return results.map((r: any) => r.id);
  }
}

export const segmentRepository = new SegmentRepository();
