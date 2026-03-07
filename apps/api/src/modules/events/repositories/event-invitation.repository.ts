import { db } from '../../../infrastructure/database/kysely.js';
import type { PaginationResult } from '../../../infrastructure/database/base-repository.js';

export class EventInvitationRepository {
  async findByEvent(
    eventId: string,
    filters: { page?: number; limit?: number; status?: string } = {}
  ): Promise<PaginationResult<any>> {
    const page = filters.page ?? 1;
    const limit = filters.limit ?? 20;
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('event_invitations')
      .where('event_id', '=', eventId);

    if (filters.status) query = query.where('status', '=', filters.status) as any;

    const [data, countResult] = await Promise.all([
      query
        .selectAll()
        .orderBy('created_at', 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      query
        .select((eb: any) => eb.fn.countAll().as('count'))
        .executeTakeFirst(),
    ]);

    const total = Number((countResult as any)?.count ?? 0);
    const totalPages = Math.ceil(total / limit);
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
      .selectFrom('event_invitations')
      .where('id', '=', id)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findByToken(rsvpToken: string): Promise<any | null> {
    const result = await db
      .selectFrom('event_invitations as i')
      .innerJoin('events as e', 'e.id', 'i.event_id')
      .innerJoin('organizations as o', 'o.id', 'i.organization_id')
      .where('i.rsvp_token', '=', rsvpToken)
      .select([
        'i.id',
        'i.event_id',
        'i.organization_id',
        'i.contact_id',
        'i.email',
        'i.first_name',
        'i.last_name',
        'i.status',
        'i.rsvp_token',
        'i.custom_message',
        'i.ticket_id',
        'i.sent_at',
        'i.opened_at',
        'i.responded_at',
        'i.response_note',
        'i.created_at',
        'i.updated_at',
        'e.name as event_name',
        'e.description as event_description',
        'e.start_date as event_start_date',
        'e.end_date as event_end_date',
        'e.venue_name as event_venue_name',
        'e.venue_address as event_venue_address',
        'e.is_virtual as event_is_virtual',
        'e.virtual_url as event_virtual_url',
        'e.cover_image_url as event_cover_image_url',
        'e.status as event_status',
        'o.name as organization_name',
      ])
      .executeTakeFirst();
    return result || null;
  }

  async findByEmail(eventId: string, email: string): Promise<any | null> {
    const result = await db
      .selectFrom('event_invitations')
      .where('event_id', '=', eventId)
      .where('email', '=', email)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async create(data: any, userId: string): Promise<any> {
    return db
      .insertInto('event_invitations')
      .values({ ...data, created_by: userId })
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async createBulk(rows: any[]): Promise<any[]> {
    if (rows.length === 0) return [];
    return (db as any)
      .insertInto('event_invitations')
      .values(rows)
      .onConflict((oc: any) => oc.columns(['event_id', 'email']).doNothing())
      .returningAll()
      .execute();
  }

  async update(id: string, data: any): Promise<any | null> {
    const result = await db
      .updateTable('event_invitations')
      .set({ ...data, updated_at: new Date() })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async updateByToken(token: string, data: any): Promise<any | null> {
    const result = await db
      .updateTable('event_invitations')
      .set({ ...data, updated_at: new Date() })
      .where('rsvp_token', '=', token)
      .returningAll()
      .executeTakeFirst();
    return result || null;
  }

  async getStats(eventId: string): Promise<{
    total: number;
    sent: number;
    accepted: number;
    declined: number;
    maybe: number;
    pending: number;
    noResponse: number;
  }> {
    const rows = await db
      .selectFrom('event_invitations')
      .where('event_id', '=', eventId)
      .select((eb: any) => [
        eb.fn.countAll().as('total'),
        eb.fn.count(eb.case().when('status', 'in', ['sent', 'delivered', 'opened']).then(1).end()).as('sent'),
        eb.fn.count(eb.case().when('status', '=', 'accepted').then(1).end()).as('accepted'),
        eb.fn.count(eb.case().when('status', '=', 'declined').then(1).end()).as('declined'),
        eb.fn.count(eb.case().when('status', '=', 'maybe').then(1).end()).as('maybe'),
        eb.fn.count(eb.case().when('status', '=', 'pending').then(1).end()).as('pending'),
        eb.fn.count(eb.case().when('status', '=', 'expired').then(1).end()).as('expired'),
      ])
      .executeTakeFirst();

    const r = rows as any;
    const total = Number(r?.total ?? 0);
    const accepted = Number(r?.accepted ?? 0);
    const declined = Number(r?.declined ?? 0);
    const maybe = Number(r?.maybe ?? 0);
    const pending = Number(r?.pending ?? 0);
    const sent = Number(r?.sent ?? 0);
    return {
      total,
      sent,
      accepted,
      declined,
      maybe,
      pending,
      noResponse: sent,
    };
  }

  async findPendingForResend(eventId: string): Promise<any[]> {
    return db
      .selectFrom('event_invitations')
      .where('event_id', '=', eventId)
      .where('status', 'in', ['sent', 'delivered'])
      .selectAll()
      .execute();
  }

  async bulkUpdateStatus(ids: string[], data: any): Promise<void> {
    if (ids.length === 0) return;
    await db
      .updateTable('event_invitations')
      .set({ ...data, updated_at: new Date() })
      .where('id', 'in', ids)
      .execute();
  }
}

export const eventInvitationRepository = new EventInvitationRepository();
