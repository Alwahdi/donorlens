import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class DonorAcquisitionRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const year = params.fiscalYear ?? this.currentFiscalYear();
    const { start } = this.fiscalYearRange(year);

    const rows = await this.db
      .selectFrom('mv_donor_ytd as d')
      .where('d.organization_id', '=', organizationId)
      .where('d.fiscal_year', '=', year as any)
      .where('d.first_gift_date', '>=', new Date(start) as any)
      .select([
        'd.contact_id as contactId',
        'd.first_name as firstName',
        'd.last_name as lastName',
        'd.email',
        'd.donor_status as donorStatus',
        'd.first_gift_date as firstGiftDate',
        'd.total_given as firstYearTotal',
        'd.gift_count as firstYearGifts',
      ] as any)
      .orderBy('d.first_gift_date', 'asc')
      .limit(params.limit ?? 1000)
      .execute();

    const totalFirstGifts = rows.reduce(
      (s: number, r: any) => s + Number(r.firstYearTotal ?? 0),
      0
    );

    return {
      rows: rows as any,
      summary: {
        newDonorCount: rows.length,
        totalFirstGiftRev: totalFirstGifts,
        avgFirstGift: rows.length ? Number((totalFirstGifts / rows.length).toFixed(2)) : 0,
        fiscalYear: year,
      },
      columns: [
        this.col('firstName', 'First Name', 'string'),
        this.col('lastName', 'Last Name', 'string'),
        this.col('email', 'Email', 'string', 25),
        this.col('donorStatus', 'Status', 'string'),
        this.dateCol('firstGiftDate', 'First Gift Date'),
        this.currencyCol('firstYearTotal', 'First Year Total'),
        this.numberCol('firstYearGifts', 'First Year Gifts'),
      ],
    };
  }
}
