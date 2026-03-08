import type { Campaign } from '@dl/api';

export interface OrgBaseline {
  avgRaised: number;
  avgDonors: number;
  avgGoalPct: number;
  campaignCount: number;
  rank: number;
}

export function computeOrgBaseline(
  allCampaigns: Campaign[],
  currentId: string
): OrgBaseline | null {
  const others = allCampaigns.filter(
    (c) => c.id !== currentId && (c.raisedAmount > 0 || c.status === 'completed')
  );
  if (others.length < 1) return null;

  const current = allCampaigns.find((c) => c.id === currentId);
  if (!current) return null;

  const avgRaised = others.reduce((s, c) => s + c.raisedAmount, 0) / others.length;
  const avgDonors = others.reduce((s, c) => s + c.donorCount, 0) / others.length;

  const withGoal = others.filter((c) => c.goalAmount > 0);
  const avgGoalPct =
    withGoal.length > 0
      ? withGoal.reduce((s, c) => s + (c.raisedAmount / c.goalAmount) * 100, 0) / withGoal.length
      : 0;

  const sorted = [...allCampaigns]
    .filter((c) => c.raisedAmount > 0 || c.status !== 'draft')
    .sort((a, b) => b.raisedAmount - a.raisedAmount);
  const rank = sorted.findIndex((c) => c.id === currentId) + 1;

  return { avgRaised, avgDonors, avgGoalPct, campaignCount: others.length, rank };
}
