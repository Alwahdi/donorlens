'use client';

import { formatCurrency } from '@/lib/format';
import type { DonorAnalysis } from '@/lib/donor-nlp';

function N({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-foreground tabular-nums">{children}</span>;
}

function fmtDays(days: number): string {
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${Math.round(days)} days ago`;
  if (days < 30) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  return `${(days / 365).toFixed(1)} years ago`;
}

export function DonorNarrative({ analysis }: { analysis: DonorAnalysis }) {
  const { tier, rfm, velocity, trajectory, risk, engagementScore: engagement, suggestedAsk, lifetimeValue, avgGift, name } = analysis;

  const engagementTag = (
    <span className={
      engagement >= 70 ? 'text-emerald-600 dark:text-emerald-400 font-medium'
        : engagement >= 40 ? 'text-amber-600 dark:text-amber-400 font-medium'
        : 'text-red-600 dark:text-red-400 font-medium'
    }>
      {engagement}/100 engagement
    </span>
  );

  let body: React.ReactNode;

  if (tier === 'new') {
    body = (
      <>
        <N>{name}</N> is a new prospect with no giving history yet. Focus on building a relationship
        through discovery conversations and sharing your organization's impact before making a financial ask.
        First-time donors who receive a personal touchpoint within 48 hours are{' '}
        <N>3x more likely</N> to give again.
      </>
    );
  } else if (tier === 'lapsed') {
    body = (
      <>
        <N>{name}</N> has lapsed — their last gift was{' '}
        <N>{fmtDays(velocity.daysSinceLastGift)}</N>.
        Over their history, they contributed <N>{formatCurrency(lifetimeValue)}</N>.
        {risk.signals.length > 0 ? (
          <> Warning signals: {risk.signals[0]?.toLowerCase()}.</>
        ) : null}
        {' '}A personal re-engagement with an impact report showing what their past gifts accomplished
        can significantly improve reactivation odds. {engagementTag}.
      </>
    );
  } else if (analysis.trajectory.isUpgrading) {
    body = (
      <>
        <N>{name}</N> has contributed <N>{formatCurrency(lifetimeValue)}</N> across{' '}
        <N>{rfm.frequency >= 4 ? '20+' : rfm.frequency >= 3 ? '5–10' : `${Math.round(lifetimeValue / (avgGift || 1))}`}</N> gifts,
        averaging <N>{formatCurrency(Math.round(avgGift))}</N> per gift.
        Their giving is <span className="text-emerald-600 dark:text-emerald-400 font-medium">accelerating</span> —
        recent gifts average <N>{formatCurrency(Math.round(trajectory.recentAvg))}</N>,
        up <N>{trajectory.changePct}%</N> from earlier patterns.
        {velocity.avgDaysBetweenGifts > 0 ? (
          <> They give approximately every <N>{velocity.avgDaysBetweenGifts}</N> days.</>
        ) : null}
        {' '}This momentum supports an upgrade ask to <N>{formatCurrency(suggestedAsk)}</N>. {engagementTag}.
      </>
    );
  } else if (analysis.trajectory.isDowngrading) {
    body = (
      <>
        <N>{name}</N> has contributed <N>{formatCurrency(lifetimeValue)}</N>,
        averaging <N>{formatCurrency(Math.round(avgGift))}</N> per gift.
        However, gift amounts are{' '}
        <span className="text-amber-600 dark:text-amber-400 font-medium">declining</span> —
        recent gifts average <N>{formatCurrency(Math.round(trajectory.recentAvg))}</N>,
        down <N>{Math.abs(trajectory.changePct)}%</N> from their historic{' '}
        <N>{formatCurrency(Math.round(trajectory.historicAvg))}</N>.
        {velocity.isOverdue ? (
          <> They're also <N>{Math.round(velocity.daysSinceLastGift - velocity.avgDaysBetweenGifts)}</N> days
          past their usual cadence.</>
        ) : null}
        {' '}Proactive outreach to understand what's changed is recommended. {engagementTag}.
      </>
    );
  } else if (tier === 'champion') {
    body = (
      <>
        <N>{name}</N> is a champion donor with <N>{formatCurrency(lifetimeValue)}</N> in lifetime giving,
        averaging <N>{formatCurrency(Math.round(avgGift))}</N> per gift with an RFM profile of{' '}
        <N>{rfm.recency}/{rfm.frequency}/{rfm.monetary}</N>.
        {velocity.avgDaysBetweenGifts > 0 ? (
          <> They give approximately every <N>{velocity.avgDaysBetweenGifts}</N> days{velocity.isOverdue ? ', though they\'re currently past cadence' : ' and are on track'}.</>
        ) : null}
        {' '}Prioritize stewardship to retain this relationship — suggested next ask:{' '}
        <N>{formatCurrency(suggestedAsk)}</N>. {engagementTag}.
      </>
    );
  } else if (tier === 'major') {
    body = (
      <>
        <N>{name}</N> is a major donor with <N>{formatCurrency(lifetimeValue)}</N> in lifetime giving,
        averaging <N>{formatCurrency(Math.round(avgGift))}</N> per gift.
        Their giving pattern is{' '}
        <span className="font-medium">{trajectory.trend}</span> with a composite RFM score of{' '}
        <N>{rfm.composite}</N>/100.
        {velocity.avgDaysBetweenGifts > 0 ? (
          <> Typical cadence: every <N>{velocity.avgDaysBetweenGifts}</N> days.</>
        ) : null}
        {' '}Suggested next ask: <N>{formatCurrency(suggestedAsk)}</N>. {engagementTag}.
      </>
    );
  } else {
    // steady / growing / at-risk
    const totalGifts = lifetimeValue > 0 && avgGift > 0 ? Math.round(lifetimeValue / avgGift) : 0;
    body = (
      <>
        <N>{name}</N> has contributed <N>{formatCurrency(lifetimeValue)}</N>
        {totalGifts > 1 ? <> across <N>{totalGifts}</N> gifts</> : totalGifts === 1 ? <> with one gift</> : null},
        averaging <N>{formatCurrency(Math.round(avgGift))}</N> per gift.
        {velocity.avgDaysBetweenGifts > 0 ? (
          <> They give approximately every <N>{velocity.avgDaysBetweenGifts}</N> days
          {velocity.isOverdue ? (
            <> — currently <N>{Math.round(velocity.daysSinceLastGift - velocity.avgDaysBetweenGifts)}</N> days overdue</>
          ) : (
            <> and are within their normal cadence</>
          )}.</>
        ) : (
          <> Their last gift was <N>{fmtDays(velocity.daysSinceLastGift)}</N>.</>
        )}
        {risk.level !== 'none' && risk.signals.length > 0 ? (
          <> {risk.signals[0]}.</>
        ) : null}
        {' '}Suggested next ask: <N>{formatCurrency(suggestedAsk)}</N>. {engagementTag}.
      </>
    );
  }

  return (
    <p className="text-[13px] leading-[1.75] text-muted-foreground">{body}</p>
  );
}
