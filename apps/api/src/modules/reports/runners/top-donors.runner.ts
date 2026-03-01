import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class TopDonorsRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const year = params.fiscalYear ?? this.currentFiscalYear();
    const limit = params.limit ?? 100;

    const rows = await this.db
      .selectFrom('mv_donor_ytd as d')
      .where('d.organization_id', '=', organizationId)
      .where('d.fiscal_year', '=', year as any)
      .select([
        'd.contact_id as contactId',
        'd.first_name as firstName',
        'd.last_name as lastName',
        'd.email',
        'd.donor_status as donorStatus',
        'd.total_given as totalGiven',
        'd.gift_count as giftCount',
        'd.avg_gift as avgGift',
        'd.last_gift_date as lastGiftDate',
      ] as any)
      .orderBy('d.total_given', 'desc')
      .limit(limit)
      .execute();

    const totalRevenue = rows.reduce((s: number, r: any) => s + Number(r.totalGiven ?? 0), 0);
    const rankedRows = rows.map((r: any, i: number) => ({ ...r, rank: i + 1 }));

    return {
      rows: rankedRows,
      summary: {
        topDonorCount: rows.length,
        totalRevenue: totalRevenue,
        avgGift: rows.length ? Number((totalRevenue / rows.length).toFixed(2)) : 0,
        fiscalYear: year,
      },
      columns: [
        this.numberCol('rank', 'Rank'),
        this.col('firstName', 'First Name', 'string'),
        this.col('lastName', 'Last Name', 'string'),
        this.col('email', 'Email', 'string', 25),
        this.col('donorStatus', 'Status', 'string'),
        this.currencyCol('totalGiven', 'Total Given'),
        this.numberCol('giftCount', 'Gift Count'),
        this.currencyCol('avgGift', 'Avg Gift'),
        this.dateCol('lastGiftDate', 'Last Gift Date'),
      ],
    };
  }
}
