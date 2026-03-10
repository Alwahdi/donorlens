import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';
import type { WorkflowFiltersDto } from '../validation.js';

export class WorkflowRepository {
  async findPaginated(
    organizationId: string,
    filters: WorkflowFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let countQuery = db
      .selectFrom('workflows')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null);

    let dataQuery = db
      .selectFrom('workflows')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null);

    if (filters.status) {
      countQuery = countQuery.where('status', '=', filters.status);
      dataQuery = dataQuery.where('status', '=', filters.status);
    }

    if (filters.trigger_type) {
      countQuery = countQuery.where('trigger_type', '=', filters.trigger_type);
      dataQuery = dataQuery.where('trigger_type', '=', filters.trigger_type);
    }

    if (filters.search) {
      const term = `%${filters.search}%`;
      countQuery = countQuery.where((eb: any) =>
        eb.or([eb('name', 'ilike', term), eb('description', 'ilike', term)])
      );
      dataQuery = dataQuery.where((eb: any) =>
        eb.or([eb('name', 'ilike', term), eb('description', 'ilike', term)])
      );
    }

    const countResult = await countQuery
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number((countResult as any)?.count || 0);
    const totalPages = Math.ceil(total / limit);

    const data = await dataQuery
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

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('workflows')
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findActive(organizationId: string): Promise<any[]> {
    return db
      .selectFrom('workflows')
      .where('organization_id', '=', organizationId)
      .where('status', '=', 'active')
      .where('deleted_at', 'is', null)
      .selectAll()
      .execute();
  }

  async findActiveByTriggerType(triggerType: string): Promise<any[]> {
    return db
      .selectFrom('workflows')
      .where('trigger_type', '=', triggerType)
      .where('status', '=', 'active')
      .where('deleted_at', 'is', null)
      .selectAll()
      .execute();
  }

  async create(data: any, userId?: string): Promise<any> {
    return db
      .insertInto('workflows')
      .values({
        ...data,
        ...(userId && { created_by: userId }),
      })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: string, data: any): Promise<any | null> {
    const result = await db
      .updateTable('workflows')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async softDelete(id: string): Promise<boolean> {
    const result = await db
      .updateTable('workflows')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return Number(result.numUpdatedRows) > 0;
  }

  async incrementRunCount(id: string): Promise<void> {
    await db
      .updateTable('workflows')
      .set({
        run_count: sql`run_count + 1`,
        last_run_at: new Date(),
        updated_at: new Date(),
      } as any)
      .where('id', '=', id)
      .execute();
  }
}

export const workflowRepository = new WorkflowRepository();
