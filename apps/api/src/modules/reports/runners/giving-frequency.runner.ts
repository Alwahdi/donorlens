import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class GivingFrequencyRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    const rows = await this.db
      .selectFrom('mv_giving_frequency as g')
      .where('g.organization_id', '=', organizationId)
      .select([
        'g.contact_id as contactId',
        'g.years_active as yearsActive',
        'g.total_gifts_ever as totalGiftsEver',
        'g.lifetime_value as lifetimeValue',
        'g.most_recent_gift as mostRecentGift',
        'g.days_since_last_gift as daysSinceLastGift',
        'g.donor_segment as donorSegment',
        'g.giving_level as givingLevel',
      ] as any)
      .orderBy('g.lifetime_value', 'desc')
      .limit(params.limit ?? 1000)
      .execute();

    const majorDonors = rows.filter((r: any) => r.donorSegment === 'major').length;
    const atRiskDonors = rows.filter((r: any) => Number(r.daysSinceLastGift) > 365).length;
    const totalLtv = rows.reduce((s: number, r: any) => s + Number(r.lifetimeValue ?? 0), 0);

    return {
      rows: rows as any,
      summary: {
        totalDonors: rows.length,
        majorDonors: majorDonors,
        atRiskDonors: atRiskDonors,
        totalLtv: totalLtv,
      },
      columns: [
        this.col('donorSegment', 'Segment', 'string'),
        this.col('givingLevel', 'Giving Level', 'string'),
        this.numberCol('yearsActive', 'Years Active'),
        this.numberCol('totalGiftsEver', 'Lifetime Gifts'),
        this.currencyCol('lifetimeValue', 'Lifetime Value'),
        this.numberCol('daysSinceLastGift', 'Days Since Last Gift'),
        this.dateCol('mostRecentGift', 'Most Recent Gift'),
      ],
    };
  }
}
