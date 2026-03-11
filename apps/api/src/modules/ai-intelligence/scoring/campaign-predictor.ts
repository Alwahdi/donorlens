import { db } from '../../../infrastructure/database/kysely.js';
import { sql } from 'kysely';

interface CampaignPrediction {
  campaignId: string;
  predictedTotal: number;
  successProbability: number;
  paceScore: number;
  riskFactors: string[];
}

export async function computeCampaignPredictions(orgId: string): Promise<CampaignPrediction[]> {
  const campaigns = await (db.selectFrom('campaigns' as any) as any)
    .where('organization_id', '=', orgId)
    .where('status', '=', 'active')
    .where('deleted_at', 'is', null)
    .select(['id', 'goal_amount', 'raised_amount', 'start_date', 'end_date'])
    .execute();

  const now = Date.now();
  const results: CampaignPrediction[] = [];

  for (const c of campaigns) {
    const campaign = c as any;
    const goalAmount = Number(campaign.goalAmount ?? campaign.goal_amount ?? 0);
    const raisedAmount = Number(campaign.raisedAmount ?? campaign.raised_amount ?? 0);
    const startDate = new Date(campaign.startDate ?? campaign.start_date);
    const endDate =
      (campaign.endDate ?? campaign.end_date)
        ? new Date(campaign.endDate ?? campaign.end_date)
        : null;

    if (!endDate || goalAmount <= 0) {
      results.push({
        campaignId: campaign.id,
        predictedTotal: raisedAmount,
        successProbability: goalAmount > 0 ? Math.min(1, raisedAmount / goalAmount) : 0,
        paceScore: 0,
        riskFactors: endDate ? [] : ['no_end_date'],
      });
      continue;
    }

    const totalDays = Math.max(1, (endDate.getTime() - startDate.getTime()) / 86_400_000);
    const elapsedDays = Math.max(1, (now - startDate.getTime()) / 86_400_000);
    const remainingDays = Math.max(0, (endDate.getTime() - now) / 86_400_000);

    const progressFraction = goalAmount > 0 ? raisedAmount / goalAmount : 0;
    const timeFraction = elapsedDays / totalDays;
    const paceScore = timeFraction > 0 ? progressFraction / timeFraction : 0;

    const dailyRate = elapsedDays > 0 ? raisedAmount / elapsedDays : 0;
    const predictedTotal = Math.round((raisedAmount + dailyRate * remainingDays) * 100) / 100;

    const K = 3;
    const successProbability =
      Math.round((1 / (1 + Math.exp(-K * (paceScore - 1)))) * 10000) / 10000;

    const riskFactors: string[] = [];
    if (paceScore < 0.8) riskFactors.push('behind_pace');
    if (remainingDays < 7 && progressFraction < 0.8) riskFactors.push('deadline_approaching');

    const donorCount = await (db.selectFrom('donations' as any) as any)
      .where('organization_id', '=', orgId)
      .where('campaign_id', '=', campaign.id)
      .select(sql`count(distinct contact_id)`.as('cnt'))
      .executeTakeFirst();

    if (Number((donorCount as any)?.cnt ?? 0) < 5) {
      riskFactors.push('low_donor_count');
    }

    if (elapsedDays > 7) {
      const midpoint = new Date(startDate.getTime() + (now - startDate.getTime()) / 2);
      const firstHalf = await (db.selectFrom('donations' as any) as any)
        .where('organization_id', '=', orgId)
        .where('campaign_id', '=', campaign.id)
        .where('created_at', '<', midpoint)
        .select(sql`coalesce(sum(amount), 0)`.as('total'))
        .executeTakeFirst();
      const secondHalf = await (db.selectFrom('donations' as any) as any)
        .where('organization_id', '=', orgId)
        .where('campaign_id', '=', campaign.id)
        .where('created_at', '>=', midpoint)
        .select(sql`coalesce(sum(amount), 0)`.as('total'))
        .executeTakeFirst();

      if (Number((secondHalf as any)?.total ?? 0) < Number((firstHalf as any)?.total ?? 0) * 0.7) {
        riskFactors.push('declining_daily_rate');
      }
    }

    results.push({
      campaignId: campaign.id,
      predictedTotal,
      successProbability,
      paceScore: Math.round(paceScore * 10000) / 10000,
      riskFactors,
    });
  }

  return results;
}
