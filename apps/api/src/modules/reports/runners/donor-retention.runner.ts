import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class DonorRetentionRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const endYear = params.fiscalYear ?? this.currentFiscalYear();
    const startYear = params.compareYear ?? endYear - 5;

    const rows = await this.db
      .selectFrom('mv_donor_retention as r')
      .where('r.organization_id', '=', organizationId)
      .where('r.cohort_year', '>=', startYear as any)
      .where('r.cohort_year', '<=', endYear as any)
      .select([
        'r.cohort_year as cohortYear',
        'r.cohort_size as cohortSize',
        'r.retained_donors as retainedDonors',
        'r.lapsed_donors as lapsedDonors',
        'r.retention_rate_pct as retentionRatePct',
      ] as any)
      .orderBy('r.cohort_year', 'asc')
      .execute();

    const rates = rows.map((r: any) => Number(r.retentionRatePct ?? 0));
    const avgRate = rates.length
      ? rates.reduce((a: number, b: number) => a + b, 0) / rates.length
      : 0;
    const best = rows.reduce(
      (b: any, r: any) => (Number(r.retentionRatePct) > Number(b?.retentionRatePct ?? 0) ? r : b),
      rows[0] ?? null
    );

    return {
      rows: rows as any,
      summary: {
        avgRetentionRate: Number(avgRate.toFixed(2)),
        bestYear: best ? String((best as any).cohortYear) : '-',
        yearsAnalyzed: rows.length,
      },
      columns: [
        this.numberCol('cohortYear', 'Fiscal Year'),
        this.numberCol('cohortSize', 'Donors in Cohort'),
        this.numberCol('retainedDonors', 'Retained Next Year'),
        this.numberCol('lapsedDonors', 'Lapsed'),
        this.percentCol('retentionRatePct', 'Retention Rate %'),
      ],
    };
  }
}
