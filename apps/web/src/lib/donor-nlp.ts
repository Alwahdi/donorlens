/**
 * Donor NLP Engine
 *
 * Enterprise-grade deterministic analysis producing rich natural language
 * insights from donor data. No AI API calls — pure computation with
 * vocabulary rotation for natural-feeling output.
 */

const DAY_MS = 86_400_000;

// ─── Input Types ──────────────────────────────────────────────────────────────

export interface DonorInput {
  id: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  donorStatus: string;
  totalGiven: number;
  totalGifts: number;
  lastGiftDate: string | null;
  createdAt: string;
  tags?: string[];
}

export interface DonorDonationInput {
  id: string;
  amount: number;
  date: string;
  campaign?: string | null;
  status?: string;
}

// ─── Output Types ─────────────────────────────────────────────────────────────

export type DonorSentiment = 'champion' | 'growing' | 'steady' | 'cooling' | 'at-risk' | 'dormant';
export type DonorTier = 'champion' | 'major' | 'growing' | 'steady' | 'at-risk' | 'lapsed' | 'new';
export type GivingTrend = 'accelerating' | 'stable' | 'decelerating' | 'irregular';

export interface RFMScore {
  recency: number; // 1-5
  frequency: number; // 1-5
  monetary: number; // 1-5
  composite: number; // 0-100
}

export interface DonorVelocity {
  avgDaysBetweenGifts: number;
  daysSinceLastGift: number;
  giftCadenceRatio: number; // >1 = overdue, <1 = ahead of cadence
  isOverdue: boolean;
  expectedNextGiftDate: Date | null;
}

export interface GivingTrajectory {
  trend: GivingTrend;
  recentAvg: number;
  historicAvg: number;
  changePct: number;
  isUpgrading: boolean;
  isDowngrading: boolean;
}

export interface DonorRisk {
  level: 'none' | 'low' | 'medium' | 'high' | 'critical';
  score: number; // 0-100
  signals: string[];
}

export interface NextBestAction {
  action: string;
  reason: string;
  priority: 'high' | 'medium' | 'low';
  type: 'call' | 'email' | 'meeting' | 'ask' | 'thank' | 'report';
}

export interface DonorReportSection {
  label: string;
  narrative: string;
  sentiment: 'positive' | 'neutral' | 'warning' | 'critical';
}

export interface DonorReport {
  headline: string;
  summary: string;
  sections: DonorReportSection[];
  outlook: string;
}

export interface DonorAnalysis {
  name: string;
  tier: DonorTier;
  tierLabel: string;
  sentiment: DonorSentiment;
  rfm: RFMScore;
  velocity: DonorVelocity;
  trajectory: GivingTrajectory;
  risk: DonorRisk;
  engagementScore: number;
  suggestedAsk: number;
  lifetimeValue: number;
  avgGift: number;
  briefing: string;
  subtitle: string;
  report: DonorReport;
  nextActions: NextBestAction[];
}

export interface PortfolioAnalysis {
  headline: string;
  subtitle: string;
  healthScore: number;
  tierDistribution: Record<DonorTier, number>;
  atRiskCount: number;
  upgradeReadyCount: number;
  topDonorIds: string[];
  signals: string[];
}

// ─── Vocabulary ───────────────────────────────────────────────────────────────

function seedHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function pick<T>(seed: number, arr: readonly T[], offset = 0): T {
  return arr[(seed + offset) % arr.length]!;
}

function num(v: unknown): number {
  const n = Number(v);
  return isNaN(n) || !isFinite(n) ? 0 : n;
}

function fmtCurrency(n: number): string {
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 10_000) return `$${(n / 1_000).toFixed(1)}k`;
  if (n >= 1_000) return `$${Math.round(n).toLocaleString()}`;
  return `$${Math.round(n)}`;
}

function fmtDays(days: number): string {
  if (days < 1) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${Math.round(days)} days ago`;
  if (days < 30) return `${Math.round(days / 7)} weeks ago`;
  if (days < 365) return `${Math.round(days / 30)} months ago`;
  return `${(days / 365).toFixed(1)} years ago`;
}

const V = {
  given: ['contributed', 'given', 'donated', 'invested', 'committed'] as const,
  across: ['across', 'over', 'spanning', 'through'] as const,
  gifts: ['gifts', 'contributions', 'donations'] as const,
  averaging: ['averaging', 'at an average of', 'with a per-gift average of'] as const,
  strong: ['strong', 'impressive', 'notable', 'solid', 'consistent'] as const,
  supporter: ['supporter', 'donor', 'contributor', 'partner'] as const,
  growing: ['growing', 'increasing', 'rising', 'building'] as const,
  declining: ['declining', 'decreasing', 'slowing', 'tapering'] as const,
  consistent: ['consistent', 'reliable', 'steady', 'regular'] as const,
  risk_verb: ['showing signs of', 'at risk of', 'trending toward', 'beginning to show'] as const,
  lapsing: ['lapsing', 'disengaging', 'pulling back', 'going quiet'] as const,
  reactivate: [
    'reactivate',
    're-engage',
    'reconnect with',
    'revive the relationship with',
  ] as const,
  outreach: [
    'personal outreach',
    'a direct call',
    'a personalized message',
    'a thoughtful touchpoint',
  ] as const,
  upgrade: [
    'a modest ask increase',
    'a step-up ask',
    'an elevated gift request',
    'an upgrade conversation',
  ] as const,
  thank: [
    'a thank-you call',
    'a personal note of gratitude',
    'a recognition touchpoint',
    'an appreciation call',
  ] as const,
  impact: ['impact report', 'stewardship update', 'impact summary', 'outcomes report'] as const,
} as const;

// ─── RFM Scoring ──────────────────────────────────────────────────────────────

function computeRFM(donor: DonorInput, donations: DonorDonationInput[]): RFMScore {
  const totalGiven = num(donor.totalGiven);
  const totalGifts = num(donor.totalGifts);

  // Recency (1-5): days since last gift
  let recency = 1;
  if (donor.lastGiftDate) {
    const days = (Date.now() - new Date(donor.lastGiftDate).getTime()) / DAY_MS;
    if (days <= 30) recency = 5;
    else if (days <= 90) recency = 4;
    else if (days <= 180) recency = 3;
    else if (days <= 365) recency = 2;
    else recency = 1;
  }

  // Frequency (1-5): number of gifts
  if (totalGifts >= 12) recency >= 1 && undefined; // just for clarity
  const frequency =
    totalGifts >= 20 ? 5 : totalGifts >= 10 ? 4 : totalGifts >= 5 ? 3 : totalGifts >= 2 ? 2 : 1;

  // Monetary (1-5): total lifetime value
  const monetary =
    totalGiven >= 10000
      ? 5
      : totalGiven >= 5000
        ? 4
        : totalGiven >= 1000
          ? 3
          : totalGiven >= 250
            ? 2
            : 1;

  // Composite: weighted (recency 40%, frequency 30%, monetary 30%)
  const composite = Math.round(recency * 8 + frequency * 6 + monetary * 6);

  return { recency, frequency, monetary, composite };
}

// ─── Velocity ─────────────────────────────────────────────────────────────────

function computeVelocity(donor: DonorInput, donations: DonorDonationInput[]): DonorVelocity {
  const completed = donations
    .filter((d) => (d.status ?? 'completed') === 'completed')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (completed.length < 2) {
    const daysSince = donor.lastGiftDate
      ? (Date.now() - new Date(donor.lastGiftDate).getTime()) / DAY_MS
      : Infinity;
    return {
      avgDaysBetweenGifts: 0,
      daysSinceLastGift: daysSince === Infinity ? 999 : Math.round(daysSince),
      giftCadenceRatio: 0,
      isOverdue: false,
      expectedNextGiftDate: null,
    };
  }

  // Calculate gaps between consecutive gifts
  const gaps: number[] = [];
  for (let i = 1; i < completed.length; i++) {
    const gap =
      (new Date(completed[i]!.date).getTime() - new Date(completed[i - 1]!.date).getTime()) /
      DAY_MS;
    gaps.push(gap);
  }

  const avgGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  const daysSince =
    (Date.now() - new Date(completed[completed.length - 1]!.date).getTime()) / DAY_MS;
  const cadenceRatio = avgGap > 0 ? daysSince / avgGap : 0;

  const expectedNext =
    avgGap > 0
      ? new Date(new Date(completed[completed.length - 1]!.date).getTime() + avgGap * DAY_MS)
      : null;

  return {
    avgDaysBetweenGifts: Math.round(avgGap),
    daysSinceLastGift: Math.round(daysSince),
    giftCadenceRatio: Math.round(cadenceRatio * 100) / 100,
    isOverdue: cadenceRatio > 1.5,
    expectedNextGiftDate: expectedNext,
  };
}

// ─── Trajectory ───────────────────────────────────────────────────────────────

function computeTrajectory(donations: DonorDonationInput[]): GivingTrajectory {
  const completed = donations
    .filter((d) => (d.status ?? 'completed') === 'completed')
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (completed.length < 2) {
    return {
      trend: 'stable',
      recentAvg: completed.length === 1 ? num(completed[0]!.amount) : 0,
      historicAvg: completed.length === 1 ? num(completed[0]!.amount) : 0,
      changePct: 0,
      isUpgrading: false,
      isDowngrading: false,
    };
  }

  // Split into recent half vs historic half
  const mid = Math.floor(completed.length / 2);
  const historic = completed.slice(0, mid);
  const recent = completed.slice(mid);

  const historicAvg = historic.reduce((s, d) => s + num(d.amount), 0) / historic.length;
  const recentAvg = recent.reduce((s, d) => s + num(d.amount), 0) / recent.length;

  const changePct =
    historicAvg > 0 ? Math.round(((recentAvg - historicAvg) / historicAvg) * 100) : 0;

  // Check variance for irregularity
  const amounts = completed.map((d) => num(d.amount));
  const mean = amounts.reduce((s, a) => s + a, 0) / amounts.length;
  const variance = amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / amounts.length;
  const cv = mean > 0 ? Math.sqrt(variance) / mean : 0; // coefficient of variation

  let trend: GivingTrend;
  if (cv > 0.8) trend = 'irregular';
  else if (changePct > 15) trend = 'accelerating';
  else if (changePct < -15) trend = 'decelerating';
  else trend = 'stable';

  return {
    trend,
    recentAvg: Math.round(recentAvg * 100) / 100,
    historicAvg: Math.round(historicAvg * 100) / 100,
    changePct,
    isUpgrading: changePct > 20 && recentAvg > historicAvg,
    isDowngrading: changePct < -20 && recentAvg < historicAvg,
  };
}

// ─── Risk Assessment ──────────────────────────────────────────────────────────

function computeRisk(
  donor: DonorInput,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  rfm: RFMScore
): DonorRisk {
  const totalGifts = num(donor.totalGifts);
  const signals: string[] = [];
  let score = 0;

  // No risk signals for donors with zero gifts (prospects)
  if (totalGifts === 0) {
    if (donor.donorStatus === 'lapsed') {
      signals.push('Marked as lapsed');
      score += 25;
    } else if (donor.donorStatus === 'inactive') {
      signals.push('Marked as inactive');
      score += 30;
    }
    score = Math.min(100, score);
    const level =
      score >= 70
        ? 'critical'
        : score >= 50
          ? 'high'
          : score >= 30
            ? 'medium'
            : score >= 10
              ? 'low'
              : 'none';
    return { level, score, signals };
  }

  // Recency signals (only when there's a gift history)
  if (donor.lastGiftDate && velocity.daysSinceLastGift > 365) {
    signals.push(`No gift in ${Math.round(velocity.daysSinceLastGift / 30)} months`);
    score += 35;
  } else if (donor.lastGiftDate && velocity.daysSinceLastGift > 180) {
    signals.push(`No gift in ${Math.round(velocity.daysSinceLastGift / 30)} months`);
    score += 20;
  } else if (velocity.isOverdue) {
    signals.push('Overdue based on giving cadence');
    score += 12;
  }

  // Trajectory signals
  if (trajectory.isDowngrading) {
    signals.push(`Gift size declining ${Math.abs(trajectory.changePct)}%`);
    score += 15;
  }

  // Frequency signals — only when they actually have exactly 1 gift
  if (totalGifts === 1 && donor.donorStatus === 'active') {
    signals.push('Only 1 gift recorded — retention uncertain');
    score += 10;
  }

  // Status signals
  if (donor.donorStatus === 'lapsed') {
    signals.push('Marked as lapsed');
    score += 25;
  } else if (donor.donorStatus === 'inactive') {
    signals.push('Marked as inactive');
    score += 30;
  }

  // Cadence drift
  if (velocity.giftCadenceRatio > 2 && velocity.avgDaysBetweenGifts > 0) {
    signals.push('Gift cadence significantly slowed');
    score += 15;
  }

  score = Math.min(100, score);

  const level =
    score >= 70
      ? 'critical'
      : score >= 50
        ? 'high'
        : score >= 30
          ? 'medium'
          : score >= 10
            ? 'low'
            : 'none';

  return { level, score, signals };
}

// ─── Tier Assignment ──────────────────────────────────────────────────────────

const TIER_LABELS: Record<DonorTier, string> = {
  champion: 'Champion',
  major: 'Major Donor',
  growing: 'Growing',
  steady: 'Steady',
  'at-risk': 'At Risk',
  lapsed: 'Lapsed',
  new: 'New',
};

const TIER_CONFIG: Record<
  DonorTier,
  {
    label: string;
    color: string;
    dot: string;
    badge: string;
  }
> = {
  champion: {
    label: 'Champion',
    color: 'text-amber-600 dark:text-amber-400',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  major: {
    label: 'Major Donor',
    color: 'text-violet-600 dark:text-violet-400',
    dot: 'bg-violet-500',
    badge: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  },
  growing: {
    label: 'Growing',
    color: 'text-emerald-600 dark:text-emerald-400',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  steady: {
    label: 'Steady',
    color: 'text-blue-600 dark:text-blue-400',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  'at-risk': {
    label: 'At Risk',
    color: 'text-red-600 dark:text-red-400',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  lapsed: {
    label: 'Lapsed',
    color: 'text-slate-500 dark:text-slate-400',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  new: {
    label: 'New',
    color: 'text-sky-600 dark:text-sky-400',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
};

export { TIER_CONFIG };

function assignTier(
  donor: DonorInput,
  rfm: RFMScore,
  risk: DonorRisk,
  trajectory: GivingTrajectory
): DonorTier {
  const totalGiven = num(donor.totalGiven);
  const totalGifts = num(donor.totalGifts);

  if (donor.donorStatus === 'lapsed' || donor.donorStatus === 'inactive') return 'lapsed';
  if (donor.donorStatus === 'prospect' || totalGifts === 0) return 'new';
  if (risk.level === 'high' || risk.level === 'critical') return 'at-risk';

  // Champions: high RFM across all dimensions
  if (rfm.recency >= 4 && rfm.frequency >= 4 && rfm.monetary >= 4) return 'champion';
  if (rfm.monetary >= 5 && rfm.recency >= 3) return 'major';

  // Growing: trajectory is accelerating
  if (trajectory.isUpgrading && rfm.recency >= 3) return 'growing';

  // Steady: decent scores, no risk
  if (rfm.composite >= 40 && risk.level === 'none') return 'steady';
  if (rfm.recency >= 3 && rfm.frequency >= 2) return 'steady';

  // At-risk: medium risk signals
  if (risk.level === 'medium') return 'at-risk';

  return 'growing';
}

// ─── Engagement Score ─────────────────────────────────────────────────────────

function computeEngagement(
  donor: DonorInput,
  rfm: RFMScore,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  risk: DonorRisk
): number {
  if (donor.donorStatus === 'inactive') return 10;
  if (donor.donorStatus === 'prospect') return 20;
  if (donor.donorStatus === 'lapsed') return Math.max(5, 30 - risk.score / 2);

  // Base from RFM
  let score = rfm.composite;

  // Trajectory bonus/penalty
  if (trajectory.isUpgrading) score += 10;
  if (trajectory.isDowngrading) score -= 10;

  // Risk penalty
  score -= risk.score / 4;

  // Cadence bonus
  if (velocity.giftCadenceRatio > 0 && velocity.giftCadenceRatio < 1) {
    score += 5; // ahead of schedule
  }

  return Math.max(0, Math.min(100, Math.round(score)));
}

// ─── Suggested Ask ────────────────────────────────────────────────────────────

function computeSuggestedAsk(avgGift: number, trajectory: GivingTrajectory): number {
  if (avgGift === 0) return 50;

  let multiplier = 1.2; // default 20% uplift
  if (trajectory.isUpgrading) multiplier = 1.35;
  if (trajectory.isDowngrading) multiplier = 1.0; // don't push
  if (trajectory.trend === 'irregular') multiplier = 1.1;

  const raw = avgGift * multiplier;
  // Round to nice numbers
  if (raw < 50) return Math.round(raw / 5) * 5;
  if (raw < 500) return Math.round(raw / 25) * 25;
  if (raw < 5000) return Math.round(raw / 100) * 100;
  return Math.round(raw / 500) * 500;
}

// ─── Next Best Actions ────────────────────────────────────────────────────────

function computeNextActions(
  donor: DonorInput,
  tier: DonorTier,
  risk: DonorRisk,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  seed: number,
  avgGift: number
): NextBestAction[] {
  const actions: NextBestAction[] = [];

  if (tier === 'lapsed') {
    actions.push({
      action: `${pick(seed, V.reactivate)} ${donor.firstName ?? 'this donor'}`,
      reason: `${fmtDays(velocity.daysSinceLastGift)} since last gift`,
      priority: 'high',
      type: 'call',
    });
    actions.push({
      action: `Send ${pick(seed, V.impact, 1)}`,
      reason: 'Show what their past gifts accomplished',
      priority: 'medium',
      type: 'report',
    });
  } else if (tier === 'at-risk') {
    actions.push({
      action: `Schedule ${pick(seed, V.outreach)}`,
      reason: risk.signals[0] ?? 'Engagement declining',
      priority: 'high',
      type: 'call',
    });
  } else if (tier === 'champion') {
    actions.push({
      action: `Send ${pick(seed, V.thank)}`,
      reason: `${fmtCurrency(num(donor.totalGiven))} lifetime — stewardship keeps champions`,
      priority: 'high',
      type: 'thank',
    });
    if (trajectory.trend !== 'decelerating') {
      actions.push({
        action: `Explore ${pick(seed, V.upgrade)}`,
        reason: `Current avg ${fmtCurrency(avgGift)} — trajectory supports growth`,
        priority: 'medium',
        type: 'ask',
      });
    }
  } else if (tier === 'growing') {
    actions.push({
      action: `Try ${pick(seed, V.upgrade)}`,
      reason: `Giving up ${trajectory.changePct}% — momentum is there`,
      priority: 'medium',
      type: 'ask',
    });
  } else if (tier === 'new') {
    actions.push({
      action: 'Schedule discovery call',
      reason: 'Learn about their interests before making an ask',
      priority: 'medium',
      type: 'call',
    });
    actions.push({
      action: `Send ${pick(seed, V.impact, 2)}`,
      reason: "Show the org's impact before first ask",
      priority: 'low',
      type: 'report',
    });
  } else {
    // steady
    if (velocity.isOverdue) {
      actions.push({
        action: `Check in with ${pick(seed, V.outreach, 1)}`,
        reason: 'Gift cadence suggests they may be ready',
        priority: 'medium',
        type: 'email',
      });
    } else {
      actions.push({
        action: `Send ${pick(seed, V.impact, 1)}`,
        reason: 'Keep engagement warm between gifts',
        priority: 'low',
        type: 'report',
      });
    }
  }

  return actions.slice(0, 3);
}

// ─── Briefing Generator ───────────────────────────────────────────────────────

function generateBriefing(
  donor: DonorInput,
  tier: DonorTier,
  rfm: RFMScore,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  risk: DonorRisk,
  avgGift: number,
  suggestedAskAmt: number,
  seed: number
): string {
  const name = donor.firstName ?? 'This donor';
  const totalGiven = num(donor.totalGiven);
  const totalGifts = num(donor.totalGifts);

  if (donor.donorStatus === 'prospect' || totalGifts === 0) {
    return `${name} is a prospect with no giving history yet. Start with a discovery conversation to understand their interests before making an initial ask.`;
  }

  if (donor.donorStatus === 'inactive') {
    return `${name} is currently inactive. Review their past giving of ${fmtCurrency(totalGiven)} ${pick(seed, V.across)} ${totalGifts} ${pick(seed, V.gifts)} to identify a re-engagement strategy.`;
  }

  const parts: string[] = [];

  // Opening: giving summary
  if (totalGifts === 1) {
    parts.push(`${name} has made one gift of ${fmtCurrency(totalGiven)}.`);
  } else {
    parts.push(
      `${name} has ${pick(seed, V.given)} ${fmtCurrency(totalGiven)} ${pick(seed, V.across)} ${totalGifts} ${pick(seed, V.gifts)}, ${pick(seed, V.averaging)} ${fmtCurrency(avgGift)}.`
    );
  }

  // Trajectory insight
  if (trajectory.isUpgrading) {
    parts.push(
      `Their giving is ${pick(seed, V.growing)} — recent gifts average ${fmtCurrency(trajectory.recentAvg)}, up ${trajectory.changePct}% from earlier patterns.`
    );
  } else if (trajectory.isDowngrading) {
    parts.push(
      `Gift amounts are ${pick(seed, V.declining)} — recent average ${fmtCurrency(trajectory.recentAvg)} is ${Math.abs(trajectory.changePct)}% below their historic ${fmtCurrency(trajectory.historicAvg)}.`
    );
  } else if (totalGifts >= 3 && trajectory.trend === 'stable') {
    parts.push(
      `A ${pick(seed, V.consistent)} ${pick(seed, V.supporter)} with stable giving patterns.`
    );
  }

  // Risk/action callout
  if (risk.level === 'high' || risk.level === 'critical') {
    parts.push(
      `${risk.signals[0]}. ${pick(seed, V.outreach)} could prevent this relationship from lapsing.`
    );
  } else if (tier === 'champion') {
    parts.push(
      `Suggested next ask: ${fmtCurrency(suggestedAskAmt)}. Prioritize stewardship to retain this ${pick(seed, V.strong)} relationship.`
    );
  } else if (trajectory.isUpgrading) {
    parts.push(`Momentum supports ${pick(seed, V.upgrade)} to ${fmtCurrency(suggestedAskAmt)}.`);
  } else if (velocity.isOverdue && donor.donorStatus === 'active') {
    parts.push(
      `They're ${fmtDays(velocity.daysSinceLastGift)} since their last gift — past their usual ${velocity.avgDaysBetweenGifts}-day cadence.`
    );
  }

  return parts.join(' ');
}

function generateSubtitle(
  tier: DonorTier,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  risk: DonorRisk,
  avgGift: number,
  totalGifts: number,
  seed: number
): string {
  if (tier === 'new') return 'New prospect — no giving history';
  if (tier === 'lapsed')
    return `Lapsed ${fmtDays(velocity.daysSinceLastGift)} · ${risk.signals[0] ?? 'needs re-engagement'}`;

  const parts: string[] = [];

  if (avgGift > 0) parts.push(`${fmtCurrency(avgGift)} avg gift`);
  if (totalGifts > 1 && velocity.avgDaysBetweenGifts > 0) {
    parts.push(`every ~${velocity.avgDaysBetweenGifts}d`);
  }
  if (trajectory.trend === 'accelerating') parts.push('trending up');
  if (trajectory.trend === 'decelerating') parts.push('trending down');
  if (risk.level === 'high' || risk.level === 'critical') parts.push('needs attention');

  return parts.join(' · ') || TIER_LABELS[tier];
}

// ─── Report Generator ────────────────────────────────────────────────────────

function generateReport(
  donor: DonorInput,
  tier: DonorTier,
  rfm: RFMScore,
  velocity: DonorVelocity,
  trajectory: GivingTrajectory,
  risk: DonorRisk,
  avgGift: number,
  suggestedAskAmt: number,
  engagement: number,
  seed: number
): DonorReport {
  const name = donor.firstName ?? 'This donor';
  const totalGiven = num(donor.totalGiven);
  const totalGifts = num(donor.totalGifts);
  const sections: DonorReportSection[] = [];

  // ─ Headline
  const tierLabel = TIER_LABELS[tier];
  let headline: string;
  if (totalGifts === 0) {
    headline = `${name} — New Prospect`;
  } else if (tier === 'champion') {
    headline = `${name} — ${tierLabel} · ${fmtCurrency(totalGiven)} lifetime`;
  } else {
    headline = `${name} — ${tierLabel} · ${fmtCurrency(totalGiven)} ${pick(seed, V.across)} ${totalGifts} ${pick(seed, V.gifts)}`;
  }

  // ─ Summary (opening paragraph)
  let summary: string;
  if (totalGifts === 0) {
    summary = `${name} is a new prospect who has not yet made a gift. Focus on building a relationship through discovery conversations and sharing your organization's impact before making a financial ask.`;
  } else if (totalGifts === 1) {
    summary = `${name} made their first gift of ${fmtCurrency(totalGiven)} ${donor.lastGiftDate ? fmtDays((Date.now() - new Date(donor.lastGiftDate).getTime()) / DAY_MS) : 'recently'}. As a first-time donor, the priority is converting them into a repeat giver — second-gift retention is the strongest predictor of long-term value.`;
  } else {
    summary = `${name} has ${pick(seed, V.given)} ${fmtCurrency(totalGiven)} ${pick(seed, V.across)} ${totalGifts} ${pick(seed, V.gifts)}, ${pick(seed, V.averaging)} ${fmtCurrency(avgGift)} per gift. Their engagement score sits at ${engagement}/100 with a${rfm.composite >= 60 ? ` ${pick(seed, V.strong)}` : ''} RFM profile of ${rfm.recency}/${rfm.frequency}/${rfm.monetary}.`;
  }

  // ─ Giving Pattern section
  if (totalGifts >= 2) {
    let patternNarrative: string;
    if (velocity.avgDaysBetweenGifts > 0) {
      patternNarrative = `${name} gives approximately every ${velocity.avgDaysBetweenGifts} days. `;
      if (velocity.isOverdue) {
        patternNarrative += `They are currently ${Math.round(velocity.daysSinceLastGift - velocity.avgDaysBetweenGifts)} days past their typical cadence — ${fmtDays(velocity.daysSinceLastGift)} since their last gift.`;
      } else {
        patternNarrative += `Their last gift was ${fmtDays(velocity.daysSinceLastGift)}, which is within their normal cadence.`;
      }
    } else {
      patternNarrative = `Giving pattern is still developing with ${totalGifts} gifts on record.`;
    }
    sections.push({
      label: 'Giving Pattern',
      narrative: patternNarrative,
      sentiment: velocity.isOverdue ? 'warning' : 'positive',
    });
  }

  // ─ Trajectory section
  if (totalGifts >= 2) {
    let trajNarrative: string;
    if (trajectory.isUpgrading) {
      trajNarrative = `Gift amounts are ${pick(seed, V.growing)}. Recent gifts average ${fmtCurrency(trajectory.recentAvg)}, up ${trajectory.changePct}% from their earlier average of ${fmtCurrency(trajectory.historicAvg)}. This momentum suggests readiness for ${pick(seed, V.upgrade)} to ${fmtCurrency(suggestedAskAmt)}.`;
    } else if (trajectory.isDowngrading) {
      trajNarrative = `Gift amounts are ${pick(seed, V.declining)}. Recent gifts average ${fmtCurrency(trajectory.recentAvg)}, down ${Math.abs(trajectory.changePct)}% from their earlier ${fmtCurrency(trajectory.historicAvg)}. Consider ${pick(seed, V.outreach)} to understand what's changed.`;
    } else if (trajectory.trend === 'irregular') {
      trajNarrative = `Giving amounts vary significantly — this donor gives in irregular patterns rather than consistent amounts. Their gifts range from ${fmtCurrency(trajectory.historicAvg)} to ${fmtCurrency(trajectory.recentAvg)} in recent periods.`;
    } else {
      trajNarrative = `Giving amounts remain stable, averaging ${fmtCurrency(avgGift)} per gift. This ${pick(seed, V.consistent)} pattern indicates a ${pick(seed, V.strong)} relationship that can be nurtured toward growth.`;
    }
    sections.push({
      label: 'Trajectory',
      narrative: trajNarrative,
      sentiment: trajectory.isUpgrading
        ? 'positive'
        : trajectory.isDowngrading
          ? 'warning'
          : 'neutral',
    });
  }

  // ─ Risk Assessment section
  if (risk.level !== 'none') {
    const riskNarrative =
      risk.signals.length > 0
        ? `${risk.signals.join('. ')}. Overall risk score is ${risk.score}/100 (${risk.level}). ${
            risk.level === 'high' || risk.level === 'critical'
              ? `Immediate ${pick(seed, V.outreach)} is recommended to prevent this relationship from deteriorating further.`
              : `Monitor closely and consider proactive ${pick(seed, V.outreach)} to maintain engagement.`
          }`
        : `Risk level is ${risk.level} with a score of ${risk.score}/100.`;
    sections.push({
      label: 'Risk Assessment',
      narrative: riskNarrative,
      sentiment:
        risk.level === 'critical'
          ? 'critical'
          : risk.level === 'high'
            ? 'critical'
            : risk.level === 'medium'
              ? 'warning'
              : 'neutral',
    });
  } else if (totalGifts > 0) {
    sections.push({
      label: 'Risk Assessment',
      narrative: `No risk signals detected. ${name}'s engagement is healthy and their giving pattern shows no signs of disengagement.`,
      sentiment: 'positive',
    });
  }

  // ─ Strategic Outlook section
  if (totalGifts === 1) {
    sections.push({
      label: 'Retention Strategy',
      narrative: `First-time donors have a 20-30% retention rate industry-wide. Send ${pick(seed, V.thank)} within 48 hours, followed by ${pick(seed, V.impact)} within 2 weeks. The second gift is the most important milestone.`,
      sentiment: 'neutral',
    });
  } else if (tier === 'champion' || tier === 'major') {
    sections.push({
      label: 'Stewardship',
      narrative: `As a ${tierLabel.toLowerCase()}, ${name} warrants personalized stewardship. Consider exclusive updates, recognition opportunities, and a dedicated relationship manager. Their suggested next ask of ${fmtCurrency(suggestedAskAmt)} reflects their capacity and trajectory.`,
      sentiment: 'positive',
    });
  }

  // ─ Outlook (closing sentence)
  let outlook: string;
  if (totalGifts === 0) {
    outlook = 'Focus on relationship building before making a financial ask.';
  } else if (tier === 'champion') {
    outlook = `Prioritize retention — ${name}'s continued partnership is worth ${fmtCurrency(suggestedAskAmt)}+ annually.`;
  } else if (tier === 'at-risk' || tier === 'lapsed') {
    outlook = `Act now — ${pick(seed, V.outreach)} in the next 7 days can significantly improve re-engagement odds.`;
  } else if (trajectory.isUpgrading) {
    outlook = `Strong momentum — a well-timed ${pick(seed, V.upgrade)} could move ${name} into a higher tier.`;
  } else if (totalGifts === 1) {
    outlook = `Convert this first-time donor into a repeat giver within 90 days.`;
  } else {
    outlook = `Maintain engagement through regular ${pick(seed, V.impact)}s and timely asks at ${fmtCurrency(suggestedAskAmt)}.`;
  }

  return { headline, summary, sections, outlook };
}

// ─── Main Analysis Function ──────────────────────────────────────────────────

export function analyzeDonor(
  donor: DonorInput,
  donations: DonorDonationInput[] = []
): DonorAnalysis {
  const seed = seedHash(donor.id + (donor.firstName ?? '') + (donor.lastName ?? ''));
  const totalGiven = num(donor.totalGiven);
  const totalGifts = num(donor.totalGifts);
  const avgGift = totalGifts > 0 ? totalGiven / totalGifts : 0;

  const rfm = computeRFM(donor, donations);
  const velocity = computeVelocity(donor, donations);
  const trajectory = computeTrajectory(donations);
  const risk = computeRisk(donor, velocity, trajectory, rfm);
  const tier = assignTier(donor, rfm, risk, trajectory);
  const engagement = computeEngagement(donor, rfm, velocity, trajectory, risk);
  const suggestedAskAmt = computeSuggestedAsk(avgGift, trajectory);
  const nextActions = computeNextActions(donor, tier, risk, velocity, trajectory, seed, avgGift);
  const briefing = generateBriefing(
    donor,
    tier,
    rfm,
    velocity,
    trajectory,
    risk,
    avgGift,
    suggestedAskAmt,
    seed
  );
  const subtitle = generateSubtitle(tier, velocity, trajectory, risk, avgGift, totalGifts, seed);
  const report = generateReport(
    donor,
    tier,
    rfm,
    velocity,
    trajectory,
    risk,
    avgGift,
    suggestedAskAmt,
    engagement,
    seed
  );
  const name =
    `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown');

  return {
    name,
    tier,
    tierLabel: TIER_LABELS[tier],
    sentiment:
      tier === 'champion'
        ? 'champion'
        : tier === 'growing'
          ? 'growing'
          : tier === 'steady'
            ? 'steady'
            : tier === 'at-risk'
              ? 'cooling'
              : tier === 'lapsed'
                ? 'dormant'
                : 'steady',
    rfm,
    velocity,
    trajectory,
    risk,
    engagementScore: engagement,
    suggestedAsk: suggestedAskAmt,
    lifetimeValue: totalGiven,
    avgGift,
    briefing,
    subtitle,
    report,
    nextActions,
  };
}

// ─── Portfolio Narrator ──────────────────────────────────────────────────────

export function analyzeDonorPortfolio(donors: DonorInput[]): PortfolioAnalysis {
  if (donors.length === 0) {
    return {
      headline: 'No donors yet',
      subtitle: 'Add your first donor to start building relationships',
      healthScore: 0,
      tierDistribution: {
        champion: 0,
        major: 0,
        growing: 0,
        steady: 0,
        'at-risk': 0,
        lapsed: 0,
        new: 0,
      },
      atRiskCount: 0,
      upgradeReadyCount: 0,
      topDonorIds: [],
      signals: [],
    };
  }

  const seed = seedHash(`portfolio-${donors.length}`);
  const analyses = donors.map((d) => ({ donor: d, analysis: analyzeDonor(d) }));

  // Tier distribution
  const tierDist: Record<DonorTier, number> = {
    champion: 0,
    major: 0,
    growing: 0,
    steady: 0,
    'at-risk': 0,
    lapsed: 0,
    new: 0,
  };
  for (const { analysis } of analyses) {
    tierDist[analysis.tier]++;
  }

  const atRiskCount = tierDist['at-risk'] + tierDist.lapsed;
  const upgradeReady = analyses.filter((a) => a.analysis.trajectory.isUpgrading).length;
  const totalGiven = donors.reduce((s, d) => s + num(d.totalGiven), 0);
  const activeDonors = donors.filter((d) => d.donorStatus === 'active');
  const avgEngagement =
    analyses.length > 0
      ? Math.round(analyses.reduce((s, a) => s + a.analysis.engagementScore, 0) / analyses.length)
      : 0;

  // Top donors by lifetime value
  const topDonorIds = [...analyses]
    .sort((a, b) => b.analysis.lifetimeValue - a.analysis.lifetimeValue)
    .slice(0, 5)
    .map((a) => a.donor.id);

  // Health score
  const activeRatio = activeDonors.length / Math.max(1, donors.length);
  const championRatio = (tierDist.champion + tierDist.major) / Math.max(1, donors.length);
  const riskRatio = atRiskCount / Math.max(1, donors.length);
  const healthScore = Math.round(
    Math.min(
      100,
      avgEngagement * 0.4 + activeRatio * 30 + championRatio * 20 + (1 - riskRatio) * 10
    )
  );

  // Signals
  const signals: string[] = [];
  if (tierDist.champion > 0)
    signals.push(
      `${tierDist.champion} champion${tierDist.champion > 1 ? 's' : ''} anchoring your base`
    );
  if (upgradeReady > 0)
    signals.push(`${upgradeReady} donor${upgradeReady > 1 ? 's' : ''} ready for an upgrade ask`);
  if (atRiskCount > 0)
    signals.push(`${atRiskCount} need${atRiskCount === 1 ? 's' : ''} attention to prevent lapsing`);
  if (tierDist.new > 0)
    signals.push(`${tierDist.new} new prospect${tierDist.new > 1 ? 's' : ''} to cultivate`);

  // Headline
  const given = pick(seed, V.given);
  const supporters = pick(seed, V.supporter);
  let headline: string;
  if (activeDonors.length > 0 && totalGiven > 0) {
    headline = `${activeDonors.length} active ${supporters}${activeDonors.length > 1 ? 's have' : ' has'} ${given} ${fmtCurrency(totalGiven)} lifetime`;
  } else if (totalGiven > 0) {
    headline = `${fmtCurrency(totalGiven)} ${given} across ${donors.length} ${supporters}${donors.length > 1 ? 's' : ''}`;
  } else {
    headline = `${donors.length} ${supporters}${donors.length > 1 ? 's' : ''} in your portfolio`;
  }

  // Subtitle from signals
  const subtitle = signals.slice(0, 2).join(' · ') || `${donors.length} total donors`;

  return {
    headline,
    subtitle,
    healthScore,
    tierDistribution: tierDist,
    atRiskCount,
    upgradeReadyCount: upgradeReady,
    topDonorIds,
    signals,
  };
}
