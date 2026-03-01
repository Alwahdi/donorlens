import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class SybuntRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    let query = this.db
      .selectFrom('mv_sybunt as s')
      .where('s.organization_id', '=', organizationId);

    if (params.donorStatus?.length) {
      query = query.where('s.donor_status', 'in', params.donorStatus as any);
    }
    if (params.minAmount) {
      query = query.where('s.lifetime_total', '>=', params.minAmount as any);
    }

    const rows = await query
      .select([
        's.contact_id as contactId',
        's.first_name as firstName',
        's.last_name as lastName',
        's.email',
        's.donor_status as donorStatus',
        's.lifetime_total as lifetimeTotal',
        's.lifetime_gifts as lifetimeGifts',
        's.last_gift_date as lastGiftDate',
        's.years_lapsed as yearsLapsed',
      ] as any)
      .orderBy('s.lifetime_total', 'desc')
      .limit(params.limit ?? 1000)
      .execute();

    const totalAtRisk = rows.reduce((s: number, r: any) => s + Number(r.lifetimeTotal ?? 0), 0);
    const avgLapsed = rows.length
      ? rows.reduce((s: number, r: any) => s + Number(r.yearsLapsed ?? 0), 0) / rows.length
      : 0;

    return {
      rows: rows as any,
      summary: {
        sybuntCount: rows.length,
        lifetimeValueAtRisk: totalAtRisk,
        avgYearsLapsed: Number(avgLapsed.toFixed(1)),
      },
      columns: [
        this.col('firstName', 'First Name', 'string'),
        this.col('lastName', 'Last Name', 'string'),
        this.col('email', 'Email', 'string', 25),
        this.col('donorStatus', 'Status', 'string'),
        this.currencyCol('lifetimeTotal', 'Lifetime Total'),
        this.numberCol('lifetimeGifts', 'Lifetime Gifts'),
        this.dateCol('lastGiftDate', 'Last Gift Date'),
        this.numberCol('yearsLapsed', 'Years Since Last Gift'),
      ],
    };
  }
}
