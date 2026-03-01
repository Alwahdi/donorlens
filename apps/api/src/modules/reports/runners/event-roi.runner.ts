import { sql } from 'kysely';
import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class EventRoiRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    let query = this.db
      .selectFrom('events as e')
      .where('e.organization_id', '=', organizationId)
      .where('e.deleted_at', 'is', null)
      .leftJoin('event_attendees as a', 'a.event_id', 'e.id')
      .leftJoin('event_tickets as t', 't.event_id', 'e.id');

    if (params.campaignId) {
      query = query.where('e.campaign_id', '=', params.campaignId);
    }
    if (params.dateFrom) {
      query = query.where('e.start_date', '>=', new Date(params.dateFrom) as any);
    }
    if (params.dateTo) {
      query = query.where('e.start_date', '<=', new Date(params.dateTo) as any);
    }

    const rows = await query
      .select([
        'e.id as eventId',
        'e.name as eventName',
        'e.start_date as eventDate',
        'e.capacity',
        'e.status',
        sql<number>`COUNT(DISTINCT a.id) FILTER (WHERE a.status != 'cancelled')`.as(
          'totalAttendees'
        ),
        sql<number>`COUNT(DISTINCT a.id) FILTER (WHERE a.status = 'checked_in')`.as('checkedIn'),
        sql<number>`COALESCE(SUM(t.sold_count * t.price), 0)`.as('ticketRevenue'),
      ] as any)
      .groupBy(['e.id', 'e.name', 'e.start_date', 'e.capacity', 'e.status'])
      .orderBy('e.start_date', 'desc')
      .limit(params.limit ?? 100)
      .execute();

    const totalRevenue = rows.reduce((s: number, r: any) => s + Number(r.ticketRevenue ?? 0), 0);
    const totalAttendees = rows.reduce((s: number, r: any) => s + Number(r.totalAttendees ?? 0), 0);

    return {
      rows: rows.map((r: any) => ({
        ...r,
        capacityUtilizationPct: r.capacity
          ? Number(((Number(r.totalAttendees) / Number(r.capacity)) * 100).toFixed(1))
          : null,
      })),
      summary: {
        totalEvents: rows.length,
        totalRevenue: totalRevenue,
        totalAttendees: totalAttendees,
      },
      columns: [
        this.col('eventName', 'Event', 'string', 25),
        this.dateCol('eventDate', 'Date'),
        this.col('status', 'Status', 'string'),
        this.numberCol('totalAttendees', 'Attendees'),
        this.numberCol('checkedIn', 'Checked In'),
        this.percentCol('capacityUtilizationPct', 'Utilization %'),
        this.currencyCol('ticketRevenue', 'Ticket Revenue'),
      ],
    };
  }
}
