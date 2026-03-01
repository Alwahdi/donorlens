import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class LybuntRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    let query = this.db
      .selectFrom('mv_lybunt as l')
      .where('l.organization_id', '=', organizationId);

    if (params.donorStatus?.length) {
      query = query.where('l.donor_status', 'in', params.donorStatus as any);
    }
    if (params.minAmount) {
      query = query.where('l.last_year_total', '>=', params.minAmount as any);
    }

    const rows = await query
      .select([
        'l.contact_id as contactId',
        'l.first_name as firstName',
        'l.last_name as lastName',
        'l.email',
        'l.donor_status as donorStatus',
        'l.last_year_total as lastYearTotal',
        'l.last_year_gifts as lastYearGifts',
        'l.last_gift_date as lastGiftDate',
        'l.lybunt_year as lybuntYear',
      ] as any)
      .orderBy('l.last_year_total', 'desc')
      .limit(params.limit ?? 1000)
      .execute();

    const totalAtRisk = rows.reduce((s: number, r: any) => s + Number(r.lastYearTotal ?? 0), 0);

    return {
      rows: rows as any,
      summary: {
        lybuntCount: rows.length,
        lybuntTotalAtRisk: totalAtRisk,
        avgLastYearGift: rows.length ? Number((totalAtRisk / rows.length).toFixed(2)) : 0,
      },
      columns: [
        this.col('firstName', 'First Name', 'string'),
        this.col('lastName', 'Last Name', 'string'),
        this.col('email', 'Email', 'string', 25),
        this.col('donorStatus', 'Status', 'string'),
        this.currencyCol('lastYearTotal', 'Last Year Total'),
        this.numberCol('lastYearGifts', 'Last Year Gifts'),
        this.dateCol('lastGiftDate', 'Last Gift Date'),
      ],
    };
  }
}
