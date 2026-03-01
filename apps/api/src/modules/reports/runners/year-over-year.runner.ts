import { sql } from 'kysely';
import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class YearOverYearRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const endYear = params.fiscalYear ?? this.currentFiscalYear();
    const startYear = params.compareYear ?? endYear - 5;

    const rawRows = await this.db
      .selectFrom('mv_donor_ytd as d')
      .where('d.organization_id', '=', organizationId)
      .where('d.fiscal_year', '>=', startYear as any)
      .where('d.fiscal_year', '<=', endYear as any)
      .select([
        'd.fiscal_year as fiscalYear',
        sql<number>`count(*)`.as('donorCount'),
        sql<number>`coalesce(sum(d.total_given), 0)`.as('totalRevenue'),
        sql<number>`coalesce(sum(d.gift_count), 0)`.as('giftCount'),
        sql<number>`coalesce(avg(d.avg_gift), 0)`.as('avgGift'),
      ] as any)
      .groupBy('d.fiscal_year')
      .orderBy('d.fiscal_year', 'asc')
      .execute();

    const rows = rawRows.map((r: any, i: number) => {
      const prev = rawRows[i - 1] as any;
      return {
        fiscalYear: r.fiscalYear,
        totalRevenue: Number(r.totalRevenue ?? 0),
        donorCount: Number(r.donorCount ?? 0),
        giftCount: Number(r.giftCount ?? 0),
        avgGift: Number(Number(r.avgGift ?? 0).toFixed(2)),
        yoyRevenueChangePct: prev
          ? Number(
              (
                ((Number(r.totalRevenue) - Number(prev.totalRevenue)) / Number(prev.totalRevenue)) *
                100
              ).toFixed(2)
            )
          : null,
        yoyDonorChangePct: prev
          ? Number(
              (
                ((Number(r.donorCount) - Number(prev.donorCount)) / Number(prev.donorCount)) *
                100
              ).toFixed(2)
            )
          : null,
      };
    });

    const totalRevenue = rows.reduce((s, r) => s + r.totalRevenue, 0);
    const best = rows.reduce(
      (b, r) => (r.totalRevenue > b.totalRevenue ? r : b),
      rows[0] ?? { fiscalYear: '-', totalRevenue: 0 }
    );

    return {
      rows,
      summary: {
        yearsAnalyzed: rows.length,
        totalRevenue: totalRevenue,
        bestYear: String(best.fiscalYear),
      },
      columns: [
        this.numberCol('fiscalYear', 'Year'),
        this.currencyCol('totalRevenue', 'Total Revenue'),
        this.numberCol('donorCount', 'Donors'),
        this.numberCol('giftCount', 'Gifts'),
        this.currencyCol('avgGift', 'Avg Gift'),
        this.percentCol('yoyRevenueChangePct', 'Revenue YoY %'),
        this.percentCol('yoyDonorChangePct', 'Donors YoY %'),
      ],
    };
  }
}
