import { db } from '../../infrastructure/database/kysely.js';
import { sql } from 'kysely';
import type { ReceiptLogFiltersDto } from './validation.js';

export class TaxReceiptRepository {
  async getSettings(organizationId: string) {
    let settings = await db
      .selectFrom('receipt_settings')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .executeTakeFirst();
    if (!settings) {
      settings = await db
        .insertInto('receipt_settings')
        .values({ organization_id: organizationId })
        .returningAll()
        .executeTakeFirstOrThrow();
    }
    return settings;
  }

  async upsertSettings(organizationId: string, data: Record<string, any>) {
    const existing = await this.getSettings(organizationId);
    return db
      .updateTable('receipt_settings')
      .set({ ...data, updated_at: new Date() })
      .where('organization_id', '=', organizationId)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async getNextReceiptNumber(organizationId: string, year: number) {
    const result = await db
      .updateTable('receipt_settings')
      .set({ next_sequence: sql`next_sequence + 1` as any })
      .where('organization_id', '=', organizationId)
      .returning(['receipt_prefix', 'next_sequence'])
      .executeTakeFirstOrThrow();
    const r = result as any;
    const prefix = r.receiptPrefix ?? r.receipt_prefix ?? 'RCP';
    const seq = r.nextSequence ?? r.next_sequence ?? 1;
    return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
  }

  async createLogEntry(data: Record<string, any>) {
    return db
      .insertInto('tax_receipt_log')
      .values(data as any)
      .returningAll()
      .executeTakeFirstOrThrow();
  }

  async updateLogEntry(id: string, data: Record<string, any>) {
    return db
      .updateTable('tax_receipt_log')
      .set({ ...data, updated_at: new Date() } as any)
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async findLogEntries(organizationId: string, filters: ReceiptLogFiltersDto) {
    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const offset = (page - 1) * limit;

    let query = db
      .selectFrom('tax_receipt_log as t')
      .leftJoin('contacts as c', 'c.id', 't.contact_id')
      .where('t.organization_id', '=', organizationId);

    if (filters.receiptType) query = query.where('t.receipt_type', '=', filters.receiptType);
    if (filters.fiscalYear) query = query.where('t.fiscal_year', '=', filters.fiscalYear);
    if (filters.contactId) query = query.where('t.contact_id', '=', filters.contactId);
    if (filters.status) query = query.where('t.status' as any, '=', filters.status);
    if (filters.batchId) query = query.where('t.batch_id', '=', filters.batchId);

    const countResult = await (query as any)
      .select(sql<number>`count(*)::int`.as('count'))
      .executeTakeFirst();
    const total = countResult?.count ?? 0;

    const data = await query
      .select([
        't.id',
        't.contact_id',
        't.receipt_type',
        't.donation_id',
        't.fiscal_year',
        't.receipt_number',
        't.total_amount',
        't.donation_count',
        't.status',
        't.sent_to_email',
        't.sent_at',
        't.batch_id',
        't.created_at',
        'c.first_name',
        'c.last_name',
        'c.email',
      ] as any)
      .orderBy('t.created_at', 'desc')
      .offset(offset)
      .limit(limit)
      .execute();

    return { data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } };
  }

  async getDonorsForYear(organizationId: string, year: number) {
    return db
      .selectFrom('mv_donor_ytd')
      .selectAll()
      .where('organization_id', '=', organizationId)
      .where('fiscal_year', '=', year)
      .orderBy('last_name')
      .execute();
  }

  async getDonationsForDonorYear(organizationId: string, contactId: string, year: number) {
    return db
      .selectFrom('donations as d')
      .leftJoin('campaigns as c', 'c.id', 'd.campaign_id')
      .select(['d.id', 'd.amount', 'd.date', 'd.receipt_number', 'c.name as campaign_name'] as any)
      .where('d.organization_id', '=', organizationId)
      .where('d.contact_id', '=', contactId)
      .where('d.status', '=', 'completed')
      .where('d.deleted_at', 'is', null)
      .where(sql`extract(year from d.date)`, '=', year)
      .orderBy('d.date', 'asc')
      .execute();
  }

  async getBatchStatus(organizationId: string, batchId: string) {
    const result = await db
      .selectFrom('tax_receipt_log')
      .select([
        sql<number>`count(*)::int`.as('total'),
        sql<number>`count(*) filter (where status = 'generated' or status = 'sent' or status = 'downloaded')::int`.as(
          'generated'
        ),
        sql<number>`count(*) filter (where status = 'sent')::int`.as('sent'),
        sql<number>`count(*) filter (where status = 'failed')::int`.as('failed'),
      ])
      .where('organization_id', '=', organizationId)
      .where('batch_id', '=', batchId)
      .executeTakeFirst();

    const r = result as any;
    return {
      batchId,
      total: r?.total ?? 0,
      generated: r?.generated ?? 0,
      sent: r?.sent ?? 0,
      failed: r?.failed ?? 0,
      isComplete: (r?.generated ?? 0) + (r?.failed ?? 0) >= (r?.total ?? 0),
    };
  }
}

export const taxReceiptRepository = new TaxReceiptRepository();
