import { sql } from 'kysely';
import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class RecurringDonorsRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const rows = await this.db
      .selectFrom('donations as d')
      .innerJoin('contacts as c', 'c.id', 'd.contact_id')
      .where('d.organization_id', '=', organizationId)
      .where('d.is_recurring' as any, '=', true)
      .where('d.deleted_at' as any, 'is', null)
      .where('c.deleted_at', 'is', null)
      .select([
        'd.contact_id as contactId',
        'c.first_name as firstName',
        'c.last_name as lastName',
        'c.email',
        'd.recurring_frequency as recurringFrequency',
        'd.stripe_subscription_id as stripeSubscriptionId',
        sql<number>`SUM(d.amount)`.as('totalRecurringGiven'),
        sql<number>`COUNT(d.id)`.as('recurringGiftCount'),
        sql<number>`MAX(d.amount)`.as('lastGiftAmount'),
        sql`MAX(d.date)`.as('lastGiftDate'),
      ] as any)
      .groupBy([
        'd.contact_id',
        'c.first_name',
        'c.last_name',
        'c.email',
        'd.recurring_frequency',
        'd.stripe_subscription_id',
      ] as any)
      .orderBy(sql`SUM(d.amount)`, 'desc')
      .limit(params.limit ?? 1000)
      .execute();

    const mrr = rows.reduce((s: number, r: any) => {
      const freq = r.recurringFrequency;
      const amt = Number(r.lastGiftAmount ?? 0);
      if (freq === 'monthly') return s + amt;
      if (freq === 'weekly') return s + amt * 4.33;
      if (freq === 'annual' || freq === 'yearly') return s + amt / 12;
      return s + amt;
    }, 0);

    return {
      rows: rows as any,
      summary: {
        recurringDonors: rows.length,
        mrr: Number(mrr.toFixed(2)),
        arr: Number((mrr * 12).toFixed(2)),
      },
      columns: [
        this.col('firstName', 'First Name', 'string'),
        this.col('lastName', 'Last Name', 'string'),
        this.col('email', 'Email', 'string', 25),
        this.col('recurringFrequency', 'Frequency', 'string'),
        this.currencyCol('totalRecurringGiven', 'Total Recurring'),
        this.numberCol('recurringGiftCount', 'Gift Count'),
        this.currencyCol('lastGiftAmount', 'Last Amount'),
        this.dateCol('lastGiftDate', 'Last Gift Date'),
      ],
    };
  }
}
