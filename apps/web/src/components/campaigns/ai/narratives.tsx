'use client';

import { formatCurrency, formatDate } from '@/lib/format';
import { pick, V, type CampaignAnalysis, type SparklinePoint } from '@/lib/campaign-nlp';
import { SENTIMENT_FULL } from '@/lib/campaign-detail';
import { N } from './section-helpers';
import type { Campaign } from '@dl/api';

// ─── Executive Summary ──────────────────────────────────────────────────────

export function SummaryNarrative({
  campaign,
  analysis,
}: {
  campaign: Campaign;
  analysis: CampaignAnalysis;
}) {
  const { seed: s, pct, remaining, donors, pace, timeline, momentum, healthScore } = analysis;

  if (campaign.status === 'draft') {
    const readyItems: string[] = [];
    const missingItems: string[] = [];
    if (campaign.goalAmount > 0) readyItems.push(`a ${formatCurrency(campaign.goalAmount)} ${pick(s, V.goal)}`);
    else missingItems.push('a fundraising goal');
    if (campaign.endDate) readyItems.push('a defined timeline');
    else missingItems.push('a deadline');
    if (campaign.description) readyItems.push('a campaign story');
    else missingItems.push('a description');

    return (
      <div className="space-y-1.5">
        <p>
          <N>{campaign.name}</N> is in draft with {readyItems.length > 0 ? readyItems.join(', ') : 'minimal configuration'}.
          {missingItems.length > 0 && <> Still needs: {missingItems.join(', ')}.</>}
          {' '}Campaign readiness score is <N>{healthScore.overall}/100</N>.
        </p>
        {campaign.endDate && timeline.totalDuration && campaign.goalAmount > 0 && (
          <p>
            {pick(s, V.given)} the {timeline.totalDuration}-day window, you&apos;d need approximately{' '}
            <N>{formatCurrency(Math.round(campaign.goalAmount / timeline.totalDuration))}/day</N> to hit the mark.
            That&apos;s roughly <N>{Math.ceil(campaign.goalAmount / timeline.totalDuration / 100)}</N> gifts/day
            at the industry-average gift of ~$128. {timeline.totalDuration > 60
              ? 'Longer campaigns allow more time but risk donor fatigue — front-load your outreach.'
              : timeline.totalDuration > 30
                ? 'A solid window that balances urgency with reach.'
                : 'A short sprint — you\'ll need aggressive early outreach to build momentum fast.'}
          </p>
        )}
      </div>
    );
  }

  if (campaign.status === 'completed') {
    const over = campaign.raisedAmount - campaign.goalAmount;
    const dailyAvg = timeline.daysActive > 0 ? campaign.raisedAmount / timeline.daysActive : 0;
    return (
      <div className="space-y-1.5">
        <p>
          {pick(s, V.closed, 1)} with <N>{formatCurrency(campaign.raisedAmount)}</N> from{' '}
          <N>{donors.unique}</N> {pick(s, V.donors)}
          {timeline.daysActive > 0 && <> across <N>{timeline.daysActive}</N> days</>}
          {campaign.goalAmount > 0 &&
            (over > 0
              ? <>, {pick(s, V.exceeded)} the {pick(s, V.goal)} by <N>{formatCurrency(over)}</N> ({pct.toFixed(0)}%)</>
              : <>, reaching <N>{pct.toFixed(0)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</>
            )}.
        </p>
        <p>
          The campaign averaged <N>{formatCurrency(Math.round(dailyAvg))}/day</N> and{' '}
          <N>{pace.donationsPerDay.toFixed(1)}</N> donations/day, with an average gift of{' '}
          <N>{formatCurrency(Math.round(donors.avgGift))}</N>.
          {donors.repeatPct > 25
            ? <> A {pick(s, V.strong)} <N>{donors.repeatPct.toFixed(0)}%</N> repeat donor rate {pick(s, V.suggest)} effective donor cultivation.</>
            : donors.repeatPct > 0
              ? <> The <N>{donors.repeatPct.toFixed(0)}%</N> repeat rate has room for improvement — industry benchmark is ~45%.</>
              : <> No repeat donors — consider follow-up sequences for future campaigns.</>
          }
        </p>
      </div>
    );
  }

  if (campaign.status === 'paused') {
    return (
      <div className="space-y-1.5">
        <p>
          Paused at <N>{formatCurrency(campaign.raisedAmount)}</N> from <N>{donors.unique}</N>{' '}
          {pick(s, V.donors)}
          {campaign.goalAmount > 0 && <> — <N>{pct.toFixed(1)}%</N> of the {pick(s, V.goal)}</>}.
          {timeline.daysRemaining !== null && timeline.daysRemaining > 0 && (
            <> The deadline is <N>{timeline.daysRemaining}</N> days out — every paused day is ground lost.</>
          )}
        </p>
        <p>
          {pace.dailyVelocity > 0
            ? <>Before pausing, the campaign was moving at <N>{formatCurrency(Math.round(pace.dailyVelocity))}/day</N>. Resuming with a targeted push to your {donors.unique} existing {pick(s, V.donors)} would recapture that momentum.</>
            : <>The campaign hadn&apos;t built significant velocity before pausing. When you resume, pair it with a fresh outreach push.</>
          }
        </p>
      </div>
    );
  }

  // Active
  return (
    <div className="space-y-1.5">
      <p>
        <N>{formatCurrency(campaign.raisedAmount)}</N> {pick(s, V.raised)} from{' '}
        <N>{donors.unique}</N> {pick(s, V.donors)} in <N>{timeline.daysActive}</N> days
        {donors.avgGift > 0 && <> at an average of <N>{formatCurrency(Math.round(donors.avgGift))}</N> per gift</>}
        {pace.dailyVelocity > 0 && <>, moving at <N>{formatCurrency(Math.round(pace.dailyVelocity))}/day</N></>}
        {campaign.goalAmount > 0 && <> — <N>{pct.toFixed(1)}%</N> of the <N>{formatCurrency(campaign.goalAmount)}</N> {pick(s, V.goal)}</>}.
        {' '}Momentum: <span className={SENTIMENT_FULL[analysis.sentiment].color + ' font-medium'}>{momentum.score}/100</span>.
      </p>
      <p>
        {pace.projectedTotal !== null && pace.projectedGap !== null && campaign.goalAmount > 0 && (
          pace.projectedGap > 0
            ? <>{pick(s, V.connector)} at current {pick(s, V.pace)}, the projected finish is <N>{formatCurrency(Math.round(pace.projectedTotal))}</N> — about <N>{formatCurrency(Math.round(pace.projectedGap))}</N> short of the {pick(s, V.goal)}. {pace.requiredDaily !== null && <>Closing this gap requires accelerating from <N>{formatCurrency(Math.round(pace.dailyVelocity))}</N> to <N>{formatCurrency(Math.round(pace.requiredDaily))}/day</N> — a <N>{pace.requiredDaily > 0 ? Math.round(((pace.requiredDaily - pace.dailyVelocity) / pace.dailyVelocity) * 100) : 0}%</N> increase.</>}</>
            : <>{pick(s, V.connector)} at the current {pick(s, V.pace)}, the campaign is on track to {pick(s, V.reaching)} — and potentially {pick(s, V.exceeded)} — the {pick(s, V.goal)}. {pace.projectedCompletionDate && <>Projected completion: <N>{formatDate(pace.projectedCompletionDate.toISOString())}</N>.</>}</>
        )}
        {!pace.projectedTotal && campaign.goalAmount > 0 && donors.unique > 0 && timeline.daysRemaining === null && (
          <>{pick(s, V.connector)} without a deadline, pace tracking is limited. Setting an end date would unlock forecasting and urgency-driven communications.</>
        )}
      </p>
    </div>
  );
}

// ─── Activity Sparkline ──────────────────────────────────────────────────────

export function SparklineNarrative({
  data,
  analysis,
}: {
  data: SparklinePoint[];
  analysis: CampaignAnalysis;
}) {
  const { pace, seed: s, givingPatterns } = analysis;
  const activeDays = data.filter((d) => d.amount > 0).length;
  const totalDays = data.length;
  const peakDay = data.reduce((best, d, i) => (d.amount > data[best].amount ? i : best), 0);
  const peakAmount = data[peakDay]?.amount ?? 0;
  const zeroDays = totalDays - activeDays;

  return (
    <div className="text-[12px] text-muted-foreground leading-relaxed space-y-1">
      <p>
        Donations came in on <N>{activeDays}</N> of the last <N>{totalDays}</N> days
        (<N>{givingPatterns.activeDaysPct}%</N> active)
        {peakAmount > 0 && <>, peaking at <N>{formatCurrency(peakAmount)}</N> on day {peakDay + 1}</>}.
        {zeroDays > activeDays
          ? <> The majority of days saw no activity — {pick(s, V.suggest)} episodic rather than sustained giving.</>
          : zeroDays > 0
            ? <> Some quiet days, but giving is reasonably consistent.</>
            : <> Every day has seen activity — exceptional engagement.</>
        }
      </p>
      <p>
        {pace.trend === 'rising' && <>Volume is trending upward — this is the ideal time to amplify outreach while momentum builds.</>}
        {pace.trend === 'falling' && <>Volume has been declining. {pick(s, V.insight)}: outreach may need refreshing, or the initial audience has been exhausted. Consider expanding to new channels.</>}
        {pace.trend === 'stable' && <>Volume has been steady. A stable {pick(s, V.pace)} is {pick(s, V.healthy)} — predictable revenue makes planning easier.</>}
        {givingPatterns.burstDetected && givingPatterns.burstDescription && (
          <> Notably, a donation burst was detected ({givingPatterns.burstDescription}) — {pick(s, V.suggest)} an effective outreach moment that could be replicated.</>
        )}
      </p>
    </div>
  );
}

// ─── Pace Intelligence ───────────────────────────────────────────────────────

export function PaceNarrative({
  campaign,
  analysis,
}: {
  campaign: Campaign;
  analysis: CampaignAnalysis;
}) {
  const { pace, timeline, donors, seed: s, givingPatterns } = analysis;

  if (campaign.status === 'completed') {
    return (
      <div className="space-y-1.5">
        <p>
          Campaign ran for <N>{timeline.daysActive}</N> days, averaging{' '}
          <N>{formatCurrency(Math.round(pace.dailyVelocity))}/day</N> and{' '}
          <N>{pace.donationsPerDay.toFixed(1)}</N> donations/day.
          {donors.avgGift > 0 && <> The average gift was <N>{formatCurrency(Math.round(donors.avgGift))}</N>.</>}
        </p>
        <p>
          {pace.weeklyVelocity > 0 && <>Weekly velocity averaged <N>{formatCurrency(Math.round(pace.weeklyVelocity))}</N>. </>}
          {givingPatterns.streakDays > 1 && <>The longest streak of consecutive giving days was <N>{givingPatterns.streakDays}</N>, {pick(s, V.suggest)} {givingPatterns.streakDays >= 5 ? 'strong sustained engagement' : 'episodic donor behavior'}. </>}
          {givingPatterns.giftFrequency !== 'N/A' && <>Gift frequency was {givingPatterns.giftFrequency.toLowerCase()}.</>}
        </p>
      </div>
    );
  }

  if (campaign.status === 'draft') {
    return (
      <div className="space-y-1.5">
        <p>
          {campaign.goalAmount > 0 && timeline.totalDuration ? (
            <>
              To hit <N>{formatCurrency(campaign.goalAmount)}</N> in{' '}
              <N>{timeline.totalDuration}</N> days, you&apos;d need roughly{' '}
              <N>{formatCurrency(Math.round(campaign.goalAmount / timeline.totalDuration))}/day</N>.
              That breaks down to about <N>{formatCurrency(Math.round(campaign.goalAmount / timeline.totalDuration / 7 * 7))}/week</N>.
            </>
          ) : (
            <>Set a goal and deadline to unlock pace projections, scenario modeling, and timeline analysis.</>
          )}
        </p>
        {campaign.goalAmount > 0 && (
          <p>
            Industry data shows campaigns typically generate 35-40% of their total in the first and last weeks.
            Plan your strongest outreach for launch day and the final 5 days.
          </p>
        )}
      </div>
    );
  }

  // Active / Paused
  return (
    <div className="space-y-1.5">
      {pace.dailyVelocity > 0 && (
        <p>
          Current velocity is <N>{formatCurrency(Math.round(pace.dailyVelocity))}/day</N> ({pace.donationsPerDay.toFixed(1)} donations/day)
          {pace.requiredDaily !== null && (
            <>, but <N>{formatCurrency(Math.round(pace.requiredDaily))}/day</N> is needed to reach the {pick(s, V.goal)} on time</>
          )}.
          {pace.velocityChangePct !== 0 && !pace.isFirstWeek && (
            <> Week-over-week velocity is {pace.velocityChangePct > 0 ? 'up' : 'down'}{' '}
            <N>{Math.abs(pace.velocityChangePct).toFixed(0)}%</N>
            {Math.abs(pace.velocityChangePct) > 30
              ? ` — a ${pace.velocityChangePct > 0 ? 'significant acceleration' : 'sharp decline that needs attention'}.`
              : '.'
            }</>
          )}
        </p>
      )}
      {pace.projectedCompletionDate && !pace.onTrack && timeline.daysRemaining !== null && timeline.daysRemaining > 0 && (
        <p>
          At this rate, the goal would be reached around{' '}
          <N>{formatDate(pace.projectedCompletionDate.toISOString())}</N>
          {campaign.endDate && (
            <> — {Math.round((pace.projectedCompletionDate.getTime() - new Date(campaign.endDate).getTime()) / 86_400_000)} days after the deadline</>
          )}.
          {' '}{pick(s, V.insight)}: without a velocity increase, the campaign will fall short.
        </p>
      )}
      {givingPatterns.avgTimeBetweenGifts !== null && (
        <p>
          On average, a new donation arrives every <N>{givingPatterns.avgTimeBetweenGifts}</N> days
          {givingPatterns.longestGapDays > 1 && <>, with the longest gap being <N>{givingPatterns.longestGapDays}</N> days</>}.
          {' '}{givingPatterns.giftFrequency !== 'N/A' && <>Giving cadence: <N>{givingPatterns.giftFrequency}</N>.</>}
        </p>
      )}
    </div>
  );
}

// ─── Donor Intelligence ──────────────────────────────────────────────────────

export function DonorNarrative({ analysis }: { analysis: CampaignAnalysis }) {
  const { donors, seed: s, donorLifecycle, giftAnalysis } = analysis;

  return (
    <div className="space-y-1.5">
      <p>
        <N>{donors.unique}</N> unique {pick(s, V.donors)} have contributed{' '}
        <N>{donors.totalGifts}</N> total gifts (<N>{donors.giftsPerDonor.toFixed(1)}</N> per donor).
        {donors.repeatCount > 0 && (
          <> <N>{donors.repeatCount}</N> ({donors.repeatPct.toFixed(0)}%) are repeat {pick(s, V.donors)}
            {donors.repeatPct >= 30
              ? ` — ${pick(s, V.strong)} retention that ${pick(s, V.suggest)} effective stewardship.`
              : donors.repeatPct > 0
                ? ' — below the industry benchmark of ~45%, indicating room for follow-up improvement.'
                : '.'
            }</>
        )}
        {donors.repeatCount === 0 && donors.unique > 0 && (
          <> No repeat {pick(s, V.donors)} yet — a key area to focus on. Industry average repeat rate is ~45%, and repeat donors give 2-3x more over time.</>
        )}
      </p>
      {donors.topConcentrationPct > 30 && donors.unique >= 3 && (
        <p>
          {donors.unique >= 5
            ? <>Top 10% of {pick(s, V.donors)} account for <N>{donors.topConcentrationPct.toFixed(0)}%</N> of total funds</>
            : <>The largest {pick(s, V.donors)} accounts for <N>{donors.topConcentrationPct.toFixed(0)}%</N> of total funds</>
          }
          {' '}— {donors.topConcentrationPct > 60
            ? `this is ${pick(s, V.concentrated)}. If your top donor disengages, the campaign loses a majority of its revenue. Broadening the base is critical.`
            : donors.topConcentrationPct > 40
              ? 'moderate concentration. Manageable now, but worth diversifying to reduce single-donor risk.'
              : `${pick(s, V.broad)} — healthy distribution that reduces risk.`
          }
        </p>
      )}
      {donors.buckets.length > 0 && donors.topBucket && (
        <p>
          The dominant gift range is <N>{donors.topBucket.label}</N> ({donors.topBucket.pct.toFixed(0)}% of revenue).
          {giftAnalysis.upgradePool > 0 && (
            <> <N>{giftAnalysis.upgradePool}</N> {pick(s, V.donors)} are giving below the 60th percentile and represent an upgrade {pick(s, V.opportunity)} — nudging them up could unlock an estimated <N>{formatCurrency(giftAnalysis.upgradeRevenuePotential)}</N> in additional revenue.</>
          )}
        </p>
      )}
    </div>
  );
}

// ─── Gift Analysis Narrative ─────────────────────────────────────────────────

export function GiftAnalysisNarrative({ analysis }: { analysis: CampaignAnalysis }) {
  const { giftAnalysis, donors, seed: s } = analysis;

  if (donors.unique === 0) return null;

  return (
    <div className="space-y-1.5">
      <p>
        Gift amounts range from <N>{formatCurrency(donors.smallest.amount)}</N> to{' '}
        <N>{formatCurrency(donors.largest.amount)}</N>, with a median of{' '}
        <N>{formatCurrency(Math.round(donors.medianGift))}</N> and a mean of{' '}
        <N>{formatCurrency(Math.round(donors.avgGift))}</N>.
        {giftAnalysis.medianToMeanRatio < 0.7 && donors.unique >= 3 && (
          <> The median is significantly below the mean (ratio: <N>{giftAnalysis.medianToMeanRatio.toFixed(2)}</N>), indicating a few large gifts are skewing the average upward. Most {pick(s, V.donors)} give closer to <N>{formatCurrency(Math.round(donors.medianGift))}</N>.</>
        )}
        {giftAnalysis.medianToMeanRatio >= 0.7 && giftAnalysis.medianToMeanRatio <= 1.3 && donors.unique >= 3 && (
          <> Mean and median are closely aligned, {pick(s, V.suggest)} a relatively uniform giving {pick(s, V.pattern)}.</>
        )}
      </p>
      {giftAnalysis.sweetSpot > 0 && (
        <p>
          The gift sweet spot is around <N>{formatCurrency(giftAnalysis.sweetSpot)}</N>, and the optimal suggested ask amount is{' '}
          <N>{formatCurrency(giftAnalysis.optimalAsk)}</N> (20% above median).
          {giftAnalysis.iqr > 0 && (
            <> The interquartile range is <N>{formatCurrency(giftAnalysis.percentile25)}</N> to{' '}
            <N>{formatCurrency(giftAnalysis.percentile75)}</N> — suggesting your donation page should offer{' '}
            <N>{formatCurrency(giftAnalysis.percentile25)}</N>, <N>{formatCurrency(giftAnalysis.sweetSpot)}</N>, and{' '}
            <N>{formatCurrency(giftAnalysis.percentile75)}</N> as preset options.</>
          )}
        </p>
      )}
      {giftAnalysis.coefficientOfVariation > 0.5 && donors.unique >= 3 && (
        <p>
          Gift size variation is high (CV: <N>{giftAnalysis.coefficientOfVariation.toFixed(2)}</N>). This means your {pick(s, V.donors)} have very different giving capacities — segment your communications accordingly. Major-gift prospects should receive different asks than your mid-range base.
        </p>
      )}
    </div>
  );
}

// ─── Giving Patterns Narrative ───────────────────────────────────────────────

export function GivingPatternsNarrative({ analysis }: { analysis: CampaignAnalysis }) {
  const { givingPatterns, seed: s, donors, timeline } = analysis;

  if (donors.unique === 0) return null;

  const peakDayData = givingPatterns.dayOfWeek.reduce((best, d) => d.amount > best.amount ? d : best);
  const quietDays = givingPatterns.dayOfWeek.filter((d) => d.count === 0);

  return (
    <div className="space-y-1.5">
      <p>
        <N>{peakDayData.day}s</N> are the strongest giving day, generating{' '}
        <N>{formatCurrency(Math.round(peakDayData.amount))}</N> ({peakDayData.pctOfTotal.toFixed(0)}% of total revenue) from <N>{peakDayData.count}</N> donation{peakDayData.count !== 1 ? 's' : ''}.
        {quietDays.length > 0 && (
          <> {quietDays.length === 1
            ? <>{quietDays[0].day}s saw no activity</>
            : <>{quietDays.length} days of the week ({quietDays.map((d) => d.shortDay).join(', ')}) saw no activity</>
          } — consider scheduling outreach for these gaps.</>
        )}
      </p>
      <p>
        {givingPatterns.avgTimeBetweenGifts !== null && (
          <>Average time between gifts: <N>{givingPatterns.avgTimeBetweenGifts}</N> days. </>
        )}
        {givingPatterns.streakDays > 1 && (
          <>Best consecutive giving streak: <N>{givingPatterns.streakDays}</N> day{givingPatterns.streakDays !== 1 ? 's' : ''}. </>
        )}
        {givingPatterns.activeDaysPct > 0 && (
          <>Donations occurred on <N>{givingPatterns.activeDaysPct}%</N> of active campaign days
            {givingPatterns.activeDaysPct >= 60
              ? ' — exceptional consistency.'
              : givingPatterns.activeDaysPct >= 30
                ? ' — moderate engagement.'
                : ' — sporadic, episodic giving.'
            }</>
        )}
      </p>
      {givingPatterns.burstDetected && givingPatterns.burstDescription && (
        <p>
          A giving burst was detected: {givingPatterns.burstDescription}. Bursts typically correlate with outreach events (emails, social posts, events). Identify what triggered this one and replicate it.
        </p>
      )}
    </div>
  );
}

// ─── Health Score Narrative ──────────────────────────────────────────────────

export function HealthScoreNarrative({ analysis }: { analysis: CampaignAnalysis }) {
  const { healthScore, seed: s } = analysis;
  const { components } = healthScore;

  const strongest = Object.entries(components).reduce((best, [k, v]) => v > best[1] ? [k, v] : best, ['', 0]);
  const weakest = Object.entries(components).reduce((worst, [k, v]) => v < worst[1] ? [k, v] : worst, ['', 100]);

  const labelMap: Record<string, string> = {
    pace: 'fundraising pace',
    diversity: 'donor diversity',
    engagement: 'engagement',
    retention: 'donor retention',
    growth: 'growth trajectory',
  };

  return (
    <p>
      Overall health: <N>{healthScore.overall}/100</N>.
      {strongest[0] && <> Strongest dimension: {labelMap[strongest[0]] ?? strongest[0]} at <N>{strongest[1]}/100</N>.</>}
      {weakest[0] && weakest[0] !== strongest[0] && <> Primary area for improvement: {labelMap[weakest[0]] ?? weakest[0]} at <N>{weakest[1]}/100</N>.</>}
      {healthScore.overall >= 70
        ? <> The campaign is in {pick(s, V.healthy)} shape across most dimensions.</>
        : healthScore.overall >= 45
          ? <> Mixed performance — targeted action on the weaker areas would meaningfully improve outcomes.</>
          : <> Several dimensions need attention. Focus first on {labelMap[weakest[0]] ?? 'the lowest-scoring area'} for maximum impact.</>
      }
    </p>
  );
}
