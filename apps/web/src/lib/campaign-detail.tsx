import { type ReactNode, useMemo } from 'react';
import { formatCurrency, formatDate } from '@/lib/format';
import type { Campaign, CampaignStatus } from '@dl/api';
import {
  analyzeCampaign,
  pick,
  V,
  type Sentiment,
  type CampaignAnalysis,
  type DonationInput,
} from '@/lib/campaign-nlp';

export const STATUS_CONFIG: Record<CampaignStatus, { label: string; dot: string; badge: string }> =
  {
    draft: {
      label: 'Draft',
      dot: 'bg-slate-400',
      badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    },
    active: {
      label: 'Active',
      dot: 'bg-emerald-500',
      badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    },
    paused: {
      label: 'Paused',
      dot: 'bg-amber-500',
      badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    },
    completed: {
      label: 'Completed',
      dot: 'bg-sky-500',
      badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
    },
  };

export { type CampaignStatus };

export const SENTIMENT_CONFIG: Record<Sentiment, { dot: string; color: string }> = {
  strong: { dot: 'bg-emerald-500', color: 'text-emerald-600 dark:text-emerald-400' },
  steady: { dot: 'bg-blue-500', color: 'text-blue-600 dark:text-blue-400' },
  concerning: { dot: 'bg-amber-500', color: 'text-amber-600 dark:text-amber-400' },
  critical: { dot: 'bg-red-500', color: 'text-red-600 dark:text-red-400' },
};

export const SENTIMENT_FULL: Record<
  Sentiment,
  { label: string; color: string; dot: string; bg: string }
> = {
  strong: {
    label: 'Strong',
    color: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-500/8',
  },
  steady: {
    label: 'Steady',
    color: 'text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-500',
    bg: 'bg-blue-500/8',
  },
  concerning: {
    label: 'Needs Attention',
    color: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
    bg: 'bg-amber-500/8',
  },
  critical: {
    label: 'At Risk',
    color: 'text-red-600 dark:text-red-400',
    dot: 'bg-red-500',
    bg: 'bg-red-500/8',
  },
};

export const RISK_STYLES: Record<string, { border: string }> = {
  high: { border: 'border-l-red-500' },
  medium: { border: 'border-l-amber-500' },
  low: { border: 'border-l-blue-400' },
};

export const OPPORTUNITY_STYLES: Record<string, { border: string }> = {
  high: { border: 'border-l-emerald-500' },
  medium: { border: 'border-l-blue-500' },
  low: { border: 'border-l-slate-400' },
};

export const ARC_COLORS: Record<string, string> = {
  emerald: '#10b981',
  blue: '#3b82f6',
  amber: '#f59e0b',
  red: '#ef4444',
};

export type NudgeAction =
  | { type: 'stream'; label: string; prompt: string }
  | { type: 'navigate'; label: string; href: string }
  | { type: 'edit'; label: string }
  | { type: 'share'; label: string };

export interface Nudge {
  text: string;
  action?: NudgeAction;
}

export interface FeedEntryDonation {
  id: string;
  amount: number;
  donorName: string;
  date: string;
  initials?: string;
  avatarColor?: string;
}

export type FeedEntry =
  | { kind: 'donation'; donation: FeedEntryDonation; runningTotal: number }
  | { kind: 'milestone'; label: string; date: string }
  | { kind: 'time-group'; label: string };

type TimeGroup = 'today' | 'this-week' | 'this-month' | 'older';

function getTimeGroup(dateStr: string): TimeGroup {
  const d = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = diffMs / (1000 * 60 * 60 * 24);
  if (diffDays < 1 && d.getDate() === now.getDate()) return 'today';
  if (diffDays < 7) return 'this-week';
  if (d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear()) return 'this-month';
  return 'older';
}

const TIME_GROUP_LABELS: Record<TimeGroup, string> = {
  today: 'Today',
  'this-week': 'This week',
  'this-month': 'Earlier this month',
  older: 'Older',
};

function buildSmartMilestones(
  donations: { amount: number; date: string }[],
  goalAmount: number,
  totalDonors: number
): { label: string; date: string }[] {
  if (donations.length === 0) return [];
  const chronological = [...donations].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const milestones: { label: string; date: string }[] = [];
  let runningTotal = 0;
  let donorsSeen = 0;

  const isLargeScale = donations.length > 20;
  const amountMilestones = isLargeScale ? [1000, 5000, 10000, 25000, 50000, 100000] : [];
  let nextAmountIdx = 0;
  const pctMilestones = isLargeScale ? [50, 100] : [25, 50, 75, 100];
  let nextPctIdx = 0;
  const donorMilestones = isLargeScale ? [10, 25, 50, 100, 250, 500] : [];
  let nextDonorIdx = 0;

  for (const d of chronological) {
    runningTotal += d.amount;
    donorsSeen++;

    while (
      nextAmountIdx < amountMilestones.length &&
      runningTotal >= amountMilestones[nextAmountIdx]!
    ) {
      milestones.push({
        label: `Crossed ${formatCurrency(amountMilestones[nextAmountIdx]!)}`,
        date: d.date,
      });
      nextAmountIdx++;
    }

    if (goalAmount > 0) {
      const pct = (runningTotal / goalAmount) * 100;
      while (nextPctIdx < pctMilestones.length && pct >= pctMilestones[nextPctIdx]!) {
        const label =
          pctMilestones[nextPctIdx] === 100
            ? 'Goal reached'
            : `Reached ${pctMilestones[nextPctIdx]}% of goal`;
        milestones.push({ label, date: d.date });
        nextPctIdx++;
      }
    }

    while (nextDonorIdx < donorMilestones.length && donorsSeen >= donorMilestones[nextDonorIdx]!) {
      milestones.push({ label: `${donorMilestones[nextDonorIdx]} donors`, date: d.date });
      nextDonorIdx++;
    }
  }

  if (chronological.length > 0) {
    milestones.push({ label: 'First donation received', date: chronological[0]!.date });
  }

  return milestones;
}

export function buildFeed(
  donations: FeedEntryDonation[],
  goalAmount: number,
  totalDonors: number
): FeedEntry[] {
  const chronological = [...donations].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
  );

  const milestones = buildSmartMilestones(
    chronological.map((d) => ({ amount: Number(d.amount), date: d.date })),
    goalAmount,
    totalDonors
  );

  let runningTotal = 0;
  const donationEntries = chronological.map((d) => {
    runningTotal += Number(d.amount);
    return { kind: 'donation' as const, donation: d, runningTotal };
  });

  const milestoneEntries = milestones.map((m) => ({
    kind: 'milestone' as const,
    label: m.label,
    date: m.date,
  }));

  const allEntries = [...donationEntries, ...milestoneEntries].sort((a, b) => {
    const dateA = a.kind === 'donation' ? a.donation.date : a.date;
    const dateB = b.kind === 'donation' ? b.donation.date : b.date;
    return new Date(dateB).getTime() - new Date(dateA).getTime();
  });

  const result: FeedEntry[] = [];
  let lastGroup: TimeGroup | null = null;

  for (const entry of allEntries) {
    const date = entry.kind === 'donation' ? entry.donation.date : entry.date;
    const group = getTimeGroup(date);
    if (group !== lastGroup) {
      result.push({ kind: 'time-group', label: TIME_GROUP_LABELS[group] });
      lastGroup = group;
    }
    result.push(entry);
  }

  return result;
}

export function computeNudges(campaign: Campaign, analysis: CampaignAnalysis): Nudge[] {
  const {
    seed: s,
    pct,
    remaining,
    timeline,
    opportunities,
    risks,
    donors,
    pace,
    momentum,
  } = analysis;
  const nudges: Nudge[] = [];

  if (!campaign.endDate) {
    nudges.push({
      text: `No deadline set — campaigns with a clear end date create urgency and ${pick(s, V.donors)} tend to give sooner when there's a countdown.`,
      action: { type: 'edit', label: 'Set a deadline' },
    });
  }

  if (campaign.goalAmount <= 0) {
    nudges.push({
      text: `No fundraising ${pick(s, V.goal)} defined. A specific number gives ${pick(s, V.donors)} something concrete to rally around.`,
      action: { type: 'edit', label: `Set a ${pick(s, V.goal)}` },
    });
  }

  if (!campaign.description) {
    nudges.push({
      text: `Campaign has no description — this shows on the public donation page. A compelling story converts visitors into ${pick(s, V.donors)}.`,
      action: { type: 'edit', label: 'Add a description' },
    });
  }

  if (campaign.status === 'active' && donors.unique === 0) {
    nudges.push({
      text: `Campaign is live but hasn't received any donations yet. Sharing is the fastest way to get traction.`,
      action: campaign.slug
        ? { type: 'share', label: 'Share campaign' }
        : {
            type: 'stream',
            label: 'Draft first appeal',
            prompt: `Draft a compelling first fundraising appeal email for campaign "${campaign.name}". Goal: ${campaign.goalAmount > 0 ? formatCurrency(campaign.goalAmount) : 'not set'}. Type: ${campaign.type ?? 'general'}.`,
          },
    });
  }

  if (campaign.status === 'active' && donors.unique > 0) {
    if (campaign.goalAmount > 0 && remaining > 0 && remaining <= donors.largest.amount * 3) {
      nudges.push({
        text: `Only ${formatCurrency(remaining)} left to reach the ${pick(s, V.goal)}. A targeted push to existing ${pick(s, V.donors)} could close this out.`,
        action: {
          type: 'stream',
          label: 'Draft final push',
          prompt: `Draft an urgent "we're almost there" email for campaign "${campaign.name}". We need ${formatCurrency(remaining)} more to hit ${formatCurrency(campaign.goalAmount)}. ${donors.unique} donors have contributed so far.`,
        },
      });
    }

    if (campaign.goalAmount > 0 && pct >= 100) {
      nudges.push({
        text: `Campaign has ${pick(s, V.exceeded, 2)} its ${pick(s, V.goal)} — now is the time to thank ${pick(s, V.donors)} and build goodwill.`,
        action: {
          type: 'stream',
          label: 'Draft thank-you',
          prompt: `Draft a heartfelt thank-you email for donors who contributed to campaign "${campaign.name}". We raised ${formatCurrency(campaign.raisedAmount)} from ${donors.unique} donors, exceeding our ${formatCurrency(campaign.goalAmount)} goal.`,
        },
      });
    }

    if (
      !pace.onTrack &&
      pace.requiredDaily !== null &&
      timeline.daysRemaining !== null &&
      timeline.daysRemaining > 3
    ) {
      nudges.push({
        text: `Current ${pick(s, V.pace)} is ${formatCurrency(Math.round(pace.dailyVelocity))}/day but needs ${formatCurrency(Math.round(pace.requiredDaily))}/day to hit ${pick(s, V.goal)} on time.`,
        action: {
          type: 'stream',
          label: 'Draft mid-campaign appeal',
          prompt: `Campaign "${campaign.name}" is behind pace. Currently at ${formatCurrency(campaign.raisedAmount)} of ${formatCurrency(campaign.goalAmount)} with ${timeline.daysRemaining} days left.`,
        },
      });
    }

    if (donors.unique >= 3 && donors.repeatPct < 25 && donors.repeatCount < donors.unique) {
      nudges.push({
        text: `Only ${donors.repeatPct.toFixed(0)}% of ${pick(s, V.donors)} have given more than once — there's an upgrade path for the other ${donors.unique - donors.repeatCount}.`,
        action: {
          type: 'stream',
          label: 'Draft follow-up',
          prompt: `Draft a follow-up email for first-time donors in campaign "${campaign.name}" to encourage a second gift. Average gift is ${formatCurrency(Math.round(donors.avgGift))}.`,
        },
      });
    }

    if (donors.unique > 0 && donors.unique < 10 && pace.dailyVelocity > 0) {
      nudges.push({
        text: `${pick(s, V.donors, 2)} base is still small at ${donors.unique}. Broadening reach would compound the existing ${pick(s, V.pace)}.`,
        action: campaign.slug
          ? { type: 'share', label: 'Share campaign' }
          : {
              type: 'stream',
              label: 'Expand outreach',
              prompt: `Help me expand donor outreach for campaign "${campaign.name}". Currently ${donors.unique} donors.`,
            },
      });
    }

    if (donors.unique >= 5 && donors.topConcentrationPct > 50) {
      nudges.push({
        text: `Top 10% of ${pick(s, V.donors)} account for ${donors.topConcentrationPct.toFixed(0)}% of funds — ${pick(s, V.concentrated)}. Diversifying would reduce risk.`,
        action: {
          type: 'stream',
          label: 'Draft acquisition appeal',
          prompt: `Campaign "${campaign.name}" has high donor concentration. Draft an acquisition-focused appeal to attract new smaller donors.`,
        },
      });
    }

    if (momentum.score < 40) {
      nudges.push({
        text: `Momentum is at ${momentum.score}/100 — ${momentum.label.toLowerCase()}. A targeted push could shift this.`,
        action: {
          type: 'stream',
          label: 'Build a recovery plan',
          prompt: `Campaign "${campaign.name}" momentum is low (${momentum.score}/100). Help me create a 7-day action plan to boost engagement.`,
        },
      });
    }

    if (momentum.score >= 70 && pace.trend === 'rising') {
      nudges.push({
        text: `Momentum is ${pick(s, V.strong)} at ${momentum.score}/100 and ${pick(s, V.pace)} is accelerating. Now's the time to amplify.`,
        action: campaign.slug
          ? { type: 'share', label: 'Share campaign' }
          : {
              type: 'stream',
              label: 'Draft social post',
              prompt: `Campaign "${campaign.name}" has strong momentum. Draft social media posts celebrating progress.`,
            },
      });
    }

    if (donors.newThisWeek >= 3 && !pace.isFirstWeek) {
      nudges.push({
        text: `${donors.newThisWeek} new ${pick(s, V.donors)} joined this week. A welcome note strengthens retention.`,
        action: {
          type: 'stream',
          label: 'Draft welcome email',
          prompt: `Draft a warm welcome email for new donors who gave to campaign "${campaign.name}" this week.`,
        },
      });
    }

    if (
      donors.avgGift > 0 &&
      donors.unique < 20 &&
      donors.unique >= 5 &&
      donors.avgGift > donors.medianGift * 1.5
    ) {
      nudges.push({
        text: `Average gift (${formatCurrency(Math.round(donors.avgGift))}) is notably higher than the median (${formatCurrency(Math.round(donors.medianGift))}) — a few large gifts are carrying the campaign.`,
        action: {
          type: 'stream',
          label: 'Draft mid-range appeal',
          prompt: `Campaign "${campaign.name}" relies heavily on a few large gifts. Draft an appeal targeting mid-range donors.`,
        },
      });
    }
  }

  if (timeline.isOverdue && campaign.status === 'active') {
    nudges.push({
      text: `Campaign is past its original deadline. Either extend the end date or mark it complete.`,
      action: { type: 'edit', label: 'Update deadline' },
    });
  }

  if (campaign.status === 'paused') {
    if (
      timeline.daysRemaining !== null &&
      timeline.daysRemaining < 14 &&
      timeline.daysRemaining > 0
    ) {
      nudges.push({
        text: `Only ${timeline.daysRemaining} days until the original deadline — consider extending before resuming.`,
        action: { type: 'edit', label: 'Extend deadline' },
      });
    }
    if (donors.unique > 0) {
      nudges.push({
        text: `${donors.unique} ${pick(s, V.donors)} contributed before the pause. A re-launch email would re-engage them.`,
        action: {
          type: 'stream',
          label: 'Draft re-launch email',
          prompt: `Campaign "${campaign.name}" was paused and is about to resume. Draft a re-launch email to the ${donors.unique} existing donors.`,
        },
      });
    }
  }

  if (campaign.status === 'completed') {
    if (campaign.goalAmount > 0 && pct >= 100) {
      nudges.push({
        text: `Campaign ${pick(s, V.exceeded)} its ${pick(s, V.goal)} — send a celebration email highlighting the collective impact.`,
        action: {
          type: 'stream',
          label: 'Draft celebration email',
          prompt: `Campaign "${campaign.name}" is complete! Raised ${formatCurrency(campaign.raisedAmount)} from ${donors.unique} donors, exceeding the ${formatCurrency(campaign.goalAmount)} goal.`,
        },
      });
    } else if (campaign.goalAmount > 0 && pct < 100) {
      nudges.push({
        text: `Campaign ended at ${pct.toFixed(0)}% of ${pick(s, V.goal)}. A graceful wrap-up preserves relationships for future asks.`,
        action: {
          type: 'stream',
          label: 'Draft wrap-up email',
          prompt: `Campaign "${campaign.name}" has ended at ${pct.toFixed(0)}% of its ${formatCurrency(campaign.goalAmount)} goal. Draft a graceful wrap-up email.`,
        },
      });
    }
    nudges.push({
      text: `Consider cloning this campaign as a template for your next fundraising effort.`,
      action: { type: 'navigate', label: 'View all campaigns', href: '/dashboard/campaigns' },
    });
  }

  if (nudges.length < 3) {
    for (const opp of opportunities) {
      if (nudges.length >= 4) break;
      if (nudges.some((n) => n.text === opp.detail)) continue;
      nudges.push({
        text: opp.detail,
        action: opp.actionLabel
          ? {
              type: 'stream',
              label: opp.actionLabel,
              prompt: `${opp.actionLabel} for campaign "${campaign.name}". ${opp.detail}`,
            }
          : undefined,
      });
    }
  }

  if (nudges.length < 3) {
    for (const risk of risks) {
      if (nudges.length >= 4) break;
      if (nudges.some((n) => n.text === risk.detail)) continue;
      nudges.push({
        text: risk.detail,
        action:
          risk.severity === 'high'
            ? {
                type: 'stream',
                label: 'Address this',
                prompt: `Help me address this risk for campaign "${campaign.name}": ${risk.title}. ${risk.detail}`,
              }
            : undefined,
      });
    }
  }

  return nudges;
}

export function getInsightText(
  campaign: Campaign & { status: CampaignStatus },
  analysis: CampaignAnalysis
): ReactNode {
  const { donors, pace, timeline, momentum } = analysis;

  if (campaign.status === 'draft') {
    const missing: string[] = [];
    if (campaign.goalAmount <= 0) missing.push('a goal');
    if (!campaign.endDate) missing.push('an end date');
    if (!campaign.description) missing.push('a description');
    return missing.length > 0 ? (
      <>
        Add {missing.join(' and ')} before launching — campaigns with complete profiles raise 3x
        more on average.
      </>
    ) : (
      <>Everything looks set. Ready to go live when you are.</>
    );
  }

  if (campaign.status === 'completed') {
    return donors.repeatPct > 30 ? (
      <>
        {donors.repeatPct.toFixed(0)}% of donors gave more than once — strong retention. Consider a
        follow-up campaign to this audience.
      </>
    ) : (
      <>
        Campaign is complete. A thank-you email within 48 hours increases repeat giving by up to
        40%.
      </>
    );
  }

  if (campaign.status === 'paused') {
    return timeline.daysRemaining !== null && timeline.daysRemaining > 0 ? (
      <>{timeline.daysRemaining} days left on the clock. Every paused day is momentum lost.</>
    ) : (
      <>Campaign is paused with no deadline. Consider resuming or wrapping up.</>
    );
  }

  if (pace.trend === 'rising' && momentum.score >= 60) {
    return (
      <>
        Momentum is building — {momentum.score}/100 with {pace.trend} velocity. Good time to amplify
        outreach.
      </>
    );
  }
  if (!pace.onTrack && pace.requiredDaily !== null) {
    return (
      <>
        Currently at {formatCurrency(Math.round(pace.dailyVelocity))}/day but needs{' '}
        {formatCurrency(Math.round(pace.requiredDaily))}/day to hit goal. Consider a mid-campaign
        push.
      </>
    );
  }
  if (donors.unique > 0 && donors.topConcentrationPct > 60) {
    return (
      <>
        Top donors account for {donors.topConcentrationPct.toFixed(0)}% of funds. Diversifying the
        donor base reduces risk.
      </>
    );
  }
  return (
    <>
      Campaign is active with {momentum.score}/100 momentum. {donors.unique} donor
      {donors.unique !== 1 ? 's' : ''} contributing so far.
    </>
  );
}

export function useCampaignAnalysis(
  campaign: Campaign | undefined,
  donations: DonationInput[]
): CampaignAnalysis | null {
  return useMemo(() => {
    if (!campaign) return null;

    return analyzeCampaign(
      {
        name: campaign.name,
        status: campaign.status,
        goalAmount: campaign.goalAmount,
        raisedAmount: campaign.raisedAmount,
        donorCount: campaign.donorCount,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        type: campaign.type,
        createdAt: campaign.createdAt,
      },
      donations.map((d) => ({
        id: d.id,
        amount: Number(d.amount),
        donorName: d.donorName,
        date: d.date,
      }))
    );
  }, [campaign, donations]);
}
