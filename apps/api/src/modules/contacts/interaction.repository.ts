import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { InteractionFiltersDto } from './interaction.validation.js';

export class InteractionRepository {
  async findByContact(
    organizationId: string,
    contactId: string,
    filters: InteractionFiltersDto
  ) {
    const page = Math.max(1, filters.page ?? 1);
    const limit = Math.min(100, Math.max(1, filters.limit ?? 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('contact_interactions')
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', contactId);

    if (filters.type) {
      query = query.where('type', '=', filters.type);
    }

    const [rows, countResult] = await Promise.all([
      query
        .selectAll()
        .orderBy('occurred_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      query
        .select(sql<number>`count(*)::int`.as('count'))
        .executeTakeFirstOrThrow(),
    ]);

    const total = (countResult as any).count;

    return {
      data: rows,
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

  async create(data: {
    organization_id: string;
    contact_id: string;
    type: string;
    subject: string;
    description?: string | null;
    occurred_at?: string;
    follow_up_date?: string | null;
    follow_up_note?: string;
    metadata?: Record<string, any>;
    created_by?: string | null;
  }) {
    return db
      .insertInto('contact_interactions')
      .values({
        organization_id: data.organization_id,
        contact_id: data.contact_id,
        type: data.type,
        subject: data.subject,
        description: data.description ?? null,
        occurred_at: data.occurred_at ? new Date(data.occurred_at) : new Date(),
        follow_up_date: data.follow_up_date ? new Date(data.follow_up_date) : null,
        follow_up_note: data.follow_up_note ?? null,
        metadata: data.metadata ?? {},
        created_by: data.created_by ?? null,
      } as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async findById(id: string) {
    return db
      .selectFrom('contact_interactions')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
  }

  async delete(id: string) {
    return db
      .deleteFrom('contact_interactions')
      .where('id', '=', id)
      .executeTakeFirstOrThrow();
  }

  async countUpcomingFollowUps(organizationId: string, contactId: string): Promise<number> {
    const result = await db
      .selectFrom('contact_interactions')
      .select(sql<number>`count(*)::int`.as('count'))
      .where('organization_id', '=', organizationId)
      .where('contact_id', '=', contactId)
      .where('follow_up_date', '>=', sql<Date>`CURRENT_DATE`)
      .executeTakeFirstOrThrow();
    return (result as any).count;
  }
}

export const interactionRepository = new InteractionRepository();
