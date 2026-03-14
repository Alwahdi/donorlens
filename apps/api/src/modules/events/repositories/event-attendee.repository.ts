import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class EventAttendeeRepository {
  async findByEvent(
    eventId: string,
    filters: { page?: number; limit?: number; status?: string } = {}
  ): Promise<PaginationResult<any>> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    let query = db.selectFrom('event_attendees').where('event_id', '=', eventId);

    if (filters.status) query = query.where('status', '=', filters.status) as any;

    const [data, countResult] = await Promise.all([
      query.selectAll().orderBy('registration_date', 'asc').limit(limit).offset(offset).execute(),
      query.select((eb: any) => eb.fn.countAll().as('count')).executeTakeFirst(),
    ]);

    const total = Number((countResult as any)?.count ?? 0);
    const totalPages = Math.ceil(total / limit);
    return {
      data,
      pagination: { page, limit, total, totalPages, hasNext: page < totalPages, hasPrev: page > 1 },
    };
  }

  async findById(id: string): Promise<any | null> {
    const result = await db
      .selectFrom('event_attendees')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findByEmail(eventId: string, email: string): Promise<any | null> {
    const result = await db
      .selectFrom('event_attendees')
      .where('event_id', '=', eventId)
      .where('email', '=', email)
      .where('status', 'in', ['registered', 'checked_in'])
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async create(data: any, userId: string): Promise<any> {
    return db
      .insertInto('event_attendees')
      .values({ ...data, created_by: userId, updated_by: userId })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async update(id: string, data: any, userId: string): Promise<any | null> {
    const result = await db
      .updateTable('event_attendees')
      .set({ ...data, updated_by: userId })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async checkIn(id: string, userId: string): Promise<any | null> {
    return this.update(id, { status: 'checked_in', check_in_date: new Date() }, userId);
  }

  async importFromContacts(eventId: string, contactIds: string[], userId: string): Promise<any[]> {
    const contacts = await db
      .selectFrom('contacts')
      .where('id', 'in', contactIds)
      .where('deleted_at', 'is', null)
      .select(['id', 'first_name', 'last_name', 'email', 'phone'])
      .execute();

    const rows = contacts.map((c) => ({
      event_id: eventId,
      contact_id: c.id,
      first_name: c.first_name ?? '',
      last_name: c.last_name ?? '',
      email: c.email ?? '',
      phone: c.phone,
      status: 'registered',
      created_by: userId,
      updated_by: userId,
    }));

    if (rows.length === 0) return [];

    return (db as any)
      .insertInto('event_attendees')
      .values(rows)
      .onConflict((oc: any) => oc.columns(['event_id', 'email']).doNothing())
      .returningAll()
      .execute();
  }
}

export const eventAttendeeRepository = new EventAttendeeRepository();
