import { BaseRunner } from './base-runner.js';
import type { ReportResult, ReportParameters } from '../types.js';

export class CampaignRoiRunner extends BaseRunner {
  async run(organizationId: string, params: ReportParameters): Promise<ReportResult> {
    let query = this.db
      .selectFrom('mv_campaign_roi as c')
      .where('c.organization_id', '=', organizationId);

    if (params.campaignIds?.length) {
      query = query.where('c.campaign_id', 'in', params.campaignIds as any);
    }

    const rows = await query
      .select([
        'c.campaign_id as campaignId',
        'c.campaign_name as campaignName',
        'c.campaign_type as campaignType',
        'c.goal_amount as goalAmount',
        'c.status',
        'c.total_gifts as totalGifts',
        'c.unique_donors as uniqueDonors',
        'c.total_raised as totalRaised',
        'c.avg_gift as avgGift',
        'c.largest_gift as largestGift',
        'c.goal_pct as goalPct',
        'c.platform_fees_usd as platformFeesUsd',
        'c.event_attendees as eventAttendees',
      ] as any)
      .orderBy('c.total_raised', 'desc')
      .limit(params.limit ?? 1000)
      .execute();

    const netRows = rows.map((r: any) => ({
      ...r,
      netRaised: Number(r.totalRaised ?? 0) - Number(r.platformFeesUsd ?? 0),
    }));

    const totalRaised = rows.reduce((s: number, r: any) => s + Number(r.totalRaised ?? 0), 0);
    const withGoal = rows.filter((r: any) => r.goalPct != null);
    const avgGoal = withGoal.length
      ? withGoal.reduce((s: number, r: any) => s + Number(r.goalPct ?? 0), 0) / withGoal.length
      : 0;

    return {
      rows: netRows,
      summary: {
        totalCampaigns: rows.length,
        totalRaised: totalRaised,
        avgGoalAchievement: Number(avgGoal.toFixed(1)),
      },
      columns: [
        this.col('campaignName', 'Campaign', 'string', 25),
        this.col('campaignType', 'Type', 'string'),
        this.col('status', 'Status', 'string'),
        this.currencyCol('goalAmount', 'Goal'),
        this.currencyCol('totalRaised', 'Total Raised'),
        this.currencyCol('netRaised', 'Net Raised'),
        this.percentCol('goalPct', 'Goal %'),
        this.numberCol('totalGifts', 'Gifts'),
        this.numberCol('uniqueDonors', 'Donors'),
        this.currencyCol('avgGift', 'Avg Gift'),
        this.currencyCol('platformFeesUsd', 'Platform Fees'),
      ],
    };
  }
}
