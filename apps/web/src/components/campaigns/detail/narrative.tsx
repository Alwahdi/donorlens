'use client';

import { formatCurrency, formatDate } from '@/lib/format';
import { pick, V, type CampaignAnalysis, type Sentiment } from '@/lib/campaign-nlp';
import { SENTIMENT_CONFIG } from '@/lib/campaign-detail';
import type { Campaign, CampaignStatus } from '@dl/api';

function N({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-foreground tabular-nums">{children}</span>;
}

export function Narrative({
  campaign,
  analysis,
}: {
  campaign: Campaign & { status: CampaignStatus };
  analysis: CampaignAnalysis;
}) {
  const { seed: s, sentiment: sent, pct, remaining, timeline, pace, donors, momentum } = analysis;
  const sm = SENTIMENT_CONFIG[sent];

  const momentumTag = (
    <span className={sm.color + ' font-medium'}>{momentum.score}/100 momentum</span>
  );

  const avgFragment = donors.avgGift > 0 ? (
    <> at an average of <N>{formatCurrency(Math.round(donors.avgGift))}</N> per gift</>
  ) : null;

  const velocityFragment = pace.dailyVelocity > 0 && campaign.status === 'active' ? (
    <>, moving at <N>{formatCurrency(Math.round(pace.dailyVelocity))}/day</N></>
  ) : null;

  let body: React.ReactNode;

  if (campaign.status === 'draft') {
    const hasGoal = campaign.goalAmount > 0;
    const hasEnd = !!campaign.endDate;
    body = (
      <>
        <N>{campaign.name}</N> is set up and ready to launch
        {hasGoal ? <> with a <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</> : null}
        {hasEnd ? <> targeting <N>{formatDate(campaign.endDate!)}</N></> : null}.
        {hasGoal && hasEnd && timeline.totalDuration ? (
          <> That's <N>{timeline.totalDuration}</N> days at roughly <N>{formatCurrency(Math.round(campaign.goalAmount / timeline.totalDuration))}/day</N> to hit the mark.</>
        ) : !hasGoal ? (
          <> Consider setting a {pick(s, V.goal)} — campaigns with a clear number consistently outperform open-ended ones.</>
        ) : null}
      </>
    );
  } else if (campaign.status === 'completed') {
    const over = campaign.raisedAmount - campaign.goalAmount;
    const hasGoal = campaign.goalAmount > 0;
    body = (
      <>
        {pick(s, V.closed, 1)} with <N>{formatCurrency(campaign.raisedAmount)}</N> from <N>{donors.unique}</N> {pick(s, V.donors)}
        {timeline.daysActive > 0 ? <> across <N>{timeline.daysActive}</N> days</> : null}
        {avgFragment}
        {hasGoal ? (
          over > 0
            ? <>, {pick(s, V.exceeded)} the {pick(s, V.goal)} by <N>{formatCurrency(over)}</N></>
            : <>, {pick(s, V.reaching)} <N>{pct.toFixed(0)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</>
        ) : null}.
        {' '}Final score: {momentumTag}.
      </>
    );
  } else if (campaign.status === 'paused') {
    body = (
      <>
        Paused at <N>{formatCurrency(campaign.raisedAmount)}</N> from <N>{donors.unique}</N> {pick(s, V.donors)}
        {avgFragment}
        {campaign.goalAmount > 0 ? <> — <N>{pct.toFixed(1)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</> : null}.
        {' '}{momentumTag}.
        {timeline.daysRemaining !== null && timeline.daysRemaining > 0
          ? <> {pick(s, V.given)} the deadline is <N>{timeline.daysRemaining}</N> days out, every paused day is ground lost.</>
          : null}
      </>
    );
  } else {
    const hasGoal = campaign.goalAmount > 0;
    const nearGoal = hasGoal && remaining > 0 && remaining <= donors.largest.amount * 3;

    body = nearGoal ? (
      <>
        <N>{formatCurrency(remaining)}</N> from the finish line — <N>{formatCurrency(campaign.raisedAmount)}</N> {pick(s, V.raised)} from <N>{donors.unique}</N> {pick(s, V.donors)} in <N>{timeline.daysActive}</N> days
        {avgFragment}{velocityFragment}. {momentumTag}.
      </>
    ) : pace.projectedTotal !== null && pace.projectedGap !== null && pace.projectedGap > 0 && hasGoal ? (
      <>
        <N>{formatCurrency(campaign.raisedAmount)}</N> {pick(s, V.raised)} from <N>{donors.unique}</N> {pick(s, V.donors)} in <N>{timeline.daysActive}</N> days
        {avgFragment} — <N>{pct.toFixed(1)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}.
        {velocityFragment
          ? <> Currently{velocityFragment}, the trajectory lands at <N>{formatCurrency(Math.round(pace.projectedTotal))}</N>, roughly <N>{formatCurrency(Math.round(pace.projectedGap))}</N> short unless {pick(s, V.pace)} picks up.</>
          : null}
        {' '}{momentumTag}.
      </>
    ) : pace.onTrack && hasGoal ? (
      <>
        <N>{formatCurrency(campaign.raisedAmount)}</N> {pick(s, V.raised)} from <N>{donors.unique}</N> {pick(s, V.donors)} in <N>{timeline.daysActive}</N> days
        {avgFragment}{velocityFragment} — {pick(s, V.ahead)} toward the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}.
        {' '}{momentumTag}.
        {timeline.daysRemaining !== null && timeline.daysRemaining > 0
          ? <> {pick(s, V.given)} <N>{timeline.daysRemaining}</N> days remain, there's runway here.</>
          : null}
      </>
    ) : (
      <>
        <N>{formatCurrency(campaign.raisedAmount)}</N> {pick(s, V.raised)} from <N>{donors.unique}</N> {pick(s, V.donors)} across <N>{timeline.daysActive}</N> days
        {avgFragment}{velocityFragment}
        {hasGoal ? <> — <N>{pct.toFixed(1)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</> : null}.
        {' '}{momentumTag}.
      </>
    );
  }

  return (
    <p className="text-[13px] leading-[1.75] text-muted-foreground">{body}</p>
  );
}
