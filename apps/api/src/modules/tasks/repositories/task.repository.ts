import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';
import type { TaskFiltersDto } from '../validation.js';

export class TaskRepository {
  private get database() {
    return db;
  }

  async findById(id: string): Promise<any | null> {
    const result = await this.database
      .selectFrom('tasks' as any)
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async findPaginated(
    organizationId: string,
    filters: TaskFiltersDto
  ): Promise<PaginationResult<any>> {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    const applyFilters = (qb: any) => {
      let q = qb.where('organization_id', '=', organizationId);

      if (filters.status) {
        q = q.where('status', '=', filters.status);
      }
      if (filters.priority) {
        q = q.where('priority', '=', filters.priority);
      }
      if (filters.assignedTo) {
        q = q.where('assigned_to', '=', filters.assignedTo);
      }
      if (filters.contactId) {
        q = q.where('contact_id', '=', filters.contactId);
      }
      if (filters.dueBefore) {
        q = q.where('due_date', '<=', filters.dueBefore);
      }
      if (filters.dueAfter) {
        q = q.where('due_date', '>=', filters.dueAfter);
      }

      return q;
    };

    const countResult = await applyFilters(this.database.selectFrom('tasks' as any))
      .select((eb: any) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const total = Number(countResult?.count ?? 0);
    const totalPages = Math.ceil(total / limit);

    const data = await applyFilters(this.database.selectFrom('tasks' as any))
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

  async findByContact(
    organizationId: string,
    contactId: string,
    filters: TaskFiltersDto
  ): Promise<PaginationResult<any>> {
    return this.findPaginated(organizationId, { ...filters, contactId });
  }

  async findOverdue(organizationId: string): Promise<any[]> {
    return this.database
      .selectFrom('tasks' as any)
      .where('organization_id', '=', organizationId)
      .where('due_date', '<', sql`NOW()`)
      .where('status', 'not in', ['completed', 'canceled'])
      .selectAll()
      .orderBy('due_date', 'asc')
      .execute();
  }

  async create(data: Record<string, any>): Promise<any> {
    const result = await (this.database.insertInto('tasks' as any) as any)
      .values(data)
      .returningAll()
      .executeTakeFirstOrThrow();

    return result;
  }

  async update(id: string, data: Record<string, any>): Promise<any | null> {
    const result = await (this.database.updateTable('tasks' as any) as any)
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async markCompleted(id: string): Promise<any | null> {
    const result = await (this.database.updateTable('tasks' as any) as any)
      .set({
        status: 'completed',
        completed_at: sql`NOW()`,
        updated_at: new Date(),
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();

    return result ?? null;
  }

  async hardDelete(id: string): Promise<boolean> {
    const result = await (this.database.deleteFrom('tasks' as any) as any)
      .where('id', '=', id)
      .executeTakeFirst();

    return Number(result.numDeletedRows) > 0;
  }
}

export const taskRepository = new TaskRepository();
