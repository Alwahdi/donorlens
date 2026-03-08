import { BaseRepository } from '../../../infrastructure/database/base-repository.js';
import { sql } from 'kysely';
import { db } from '../../../infrastructure/database/kysely.js';
import type { EventStats } from '../types.js';

export class EventRepository extends BaseRepository<'events', any> {
  constructor() {
    super('events');
  }

  async search(organizationId: string, searchQuery: string): Promise<any[]> {
    return this.database
      .selectFrom('events')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where(
        sql`to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))`,
        '@@',
        sql`plainto_tsquery('english', ${searchQuery})`
      )
      .selectAll()
      .limit(100)
      .execute();
  }

  async findBySlug(organizationId: string, slug: string): Promise<any | null> {
    const result = await this.query()
      .where('organization_id', '=', organizationId)
      .where('slug', '=', slug)
      .selectAll()
      .executeTakeFirst();
    return result || null;
  }

  async findPublicBySlug(orgSlug: string, eventSlug: string): Promise<any | null> {
    const result = await db
      .selectFrom('events as e')
      .innerJoin('organizations as o', 'o.id', 'e.organization_id')
      .where('o.slug', '=', orgSlug)
      .where('e.slug', '=', eventSlug)
      .where('e.status', '=', 'published')
      .where('e.deleted_at', 'is', null)
      .select([
        'e.id',
        'e.name',
        'e.slug',
        'e.type',
        'e.status',
        'e.description',
        'e.start_date',
        'e.end_date',
        'e.capacity',
        'e.cover_image_url',
        'e.is_virtual',
        'e.venue_name',
        'e.venue_address',
        'e.virtual_url',
        'e.campaign_id',
        'e.organization_id',
        'e.created_at',
        'e.updated_at',
        'o.name as org_name',
        'o.slug as org_slug',
        'o.logo_url as org_logo',
      ] as any)
      .executeTakeFirst();
    return result || null;
  }

  async getStats(eventId: string): Promise<EventStats> {
    const [attendeeStats, ticketStats, capacityRow] = await Promise.all([
      this.database
        .selectFrom('event_attendees')
        .where('event_id', '=', eventId)
        .select([
          sql<number>`COUNT(*)`.as('total'),
          sql<number>`COUNT(*) FILTER (WHERE status = 'checked_in')`.as('checked_in'),
          sql<number>`COUNT(*) FILTER (WHERE status = 'cancelled')`.as('cancelled'),
          sql<number>`COUNT(*) FILTER (WHERE status = 'no_show')`.as('no_show'),
        ])
        .executeTakeFirst(),

      this.database
        .selectFrom('event_tickets')
        .where('event_id', '=', eventId)
        .select([
          sql<number>`COALESCE(SUM(sold_count * price), 0)`.as('revenue'),
          sql<number>`COALESCE(SUM(sold_count), 0)`.as('sold_count'),
        ])
        .executeTakeFirst(),

      this.database
        .selectFrom('events')
        .where('id', '=', eventId)
        .select('capacity')
        .executeTakeFirst(),
    ]);

    return {
      totalAttendees: Number(attendeeStats?.total ?? 0),
      checkedIn: Number(attendeeStats?.checked_in ?? 0),
      cancelled: Number(attendeeStats?.cancelled ?? 0),
      noShow: Number(attendeeStats?.no_show ?? 0),
      capacity: capacityRow?.capacity ?? null,
      ticketRevenue: Number(ticketStats?.revenue ?? 0),
      soldCount: Number(ticketStats?.sold_count ?? 0),
    };
  }

  async findWithAttendeeCount(organizationId: string, filters: any): Promise<any[]> {
    let query = this.database
      .selectFrom('events as e')
      .leftJoin('event_attendees as a', (join) =>
        join.onRef('a.event_id', '=', 'e.id').on('a.status', '!=', 'cancelled')
      )
      .where('e.organization_id', '=', organizationId)
      .where('e.deleted_at', 'is', null)
      .select([
        'e.id',
        'e.name',
        'e.slug',
        'e.type',
        'e.status',
        'e.start_date',
        'e.end_date',
        'e.capacity',
        'e.cover_image_url',
        'e.is_virtual',
        'e.venue_name',
        'e.campaign_id',
        'e.created_at',
        sql<number>`COUNT(a.id)`.as('attendee_count'),
      ])
      .groupBy('e.id');

    if (filters.status) query = query.where('e.status', '=', filters.status);
    if (filters.type) query = query.where('e.type', '=', filters.type);
    if (filters.campaignId) query = query.where('e.campaign_id', '=', filters.campaignId);

    return query.orderBy('e.start_date', 'asc').limit(100).execute();
  }

  async findDraftsPastStartDate(): Promise<any[]> {
    return this.database
      .selectFrom('events')
      .where('status', '=', 'draft')
      .where('deleted_at', 'is', null)
      .where('start_date', '<=', new Date())
      .selectAll()
      .execute();
  }

  async findPublishedPastEndDate(): Promise<any[]> {
    return this.database
      .selectFrom('events')
      .where('status', '=', 'published')
      .where('deleted_at', 'is', null)
      .where('end_date', 'is not', null)
      .where('end_date', '<=', new Date())
      .selectAll()
      .execute();
  }

  async findTemplates(organizationId: string, filters: { page: number; limit: number }): Promise<any> {
    const { page, limit } = filters;
    const offset = (page - 1) * limit;

    let hasColumn = false;
    try {
      const test = await this.database
        .selectFrom('events')
        .select('is_template' as any)
        .limit(0)
        .execute();
      hasColumn = true;
    } catch { hasColumn = false; }

    if (!hasColumn) return { data: [], pagination: { page, limit, total: 0, totalPages: 0 } };

    const countResult = await this.database
      .selectFrom('events')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where('is_template' as any, '=', true)
      .select(sql<number>`COUNT(*)`.as('total'))
      .executeTakeFirst();
    const total = Number(countResult?.total ?? 0);

    const data = await this.database
      .selectFrom('events')
      .where('organization_id', '=', organizationId)
      .where('deleted_at', 'is', null)
      .where('is_template' as any, '=', true)
      .selectAll()
      .orderBy('created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return {
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

export const eventRepository = new EventRepository();
