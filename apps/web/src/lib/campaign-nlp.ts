/**
 * Campaign NLP Engine
 *
 * Deterministic template-based analysis that produces rich natural language
 * insights from campaign + donation data. No AI API calls — pure computation.
 */

const DAY_MS = 86_400_000;

// ─── Input Types ──────────────────────────────────────────────────────────────

export interface CampaignInput {
  name: string;
  status: string;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  startDate?: string | null;
  endDate?: string | null;
  type?: string | null;
  createdAt?: string;
}

export interface DonationInput {
  id: string;
  amount: number;
  donorName: string;
  date: string;
}

// ─── Output Types ─────────────────────────────────────────────────────────────

export type Sentiment = 'strong' | 'steady' | 'concerning' | 'critical';
export type Trend = 'rising' | 'stable' | 'falling';

export interface TimelineInfo {
  daysActive: number;
  daysRemaining: number | null;
  totalDuration: number | null;
  timePct: number | null;
  isOverdue: boolean;
}

export interface PaceInfo {
  dailyVelocity: number;
  weeklyVelocity: number;
  requiredDaily: number | null;
  projectedTotal: number | null;
  projectedGap: number | null;
  projectedCompletionDate: Date | null;
  onTrack: boolean;
  thisWeekAmount: number;
  thisWeekCount: number;
  lastWeekAmount: number;
  lastWeekCount: number;
  velocityChangePct: number;
  trend: Trend;
  donationsPerDay: number;
  isFirstWeek: boolean;
}

export interface DonorInfo {
  unique: number;
  repeatCount: number;
  repeatPct: number;
  avgGift: number;
  medianGift: number;
  largest: { amount: number; donor: string };
  smallest: { amount: number; donor: string };
  topConcentrationPct: number;
  newThisWeek: number;
  totalGifts: number;
  giftsPerDonor: number;
  repeatDonorRevenuePct: number;
  firstTimerAvg: number;
  repeaterAvg: number;
  topBucket: { label: string; pct: number } | null;
  buckets: { label: string; range: string; count: number; amount: number; pct: number }[];
}

export interface SparklinePoint {
  day: number;
  amount: number;
  count: number;
}

export interface MomentumInfo {
  score: number;
  trend: Trend;
  label: string;
  factors: { label: string; impact: 'positive' | 'neutral' | 'negative'; value: string }[];
}

export interface RiskSignal {
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

export interface Opportunity {
  impact: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
  actionLabel?: string;
}

export interface Scenario {
  label: string;
  description: string;
  projected: number;
  vsGoalPct: number;
  tag: 'likely' | 'possible' | 'stretch';
}

export interface HealthScore {
  overall: number;
  components: {
    pace: number;
    diversity: number;
    engagement: number;
    retention: number;
    growth: number;
  };
}

export interface DayPattern {
  day: string;
  shortDay: string;
  count: number;
  amount: number;
  pctOfTotal: number;
}

export interface GivingPatterns {
  dayOfWeek: DayPattern[];
  peakDay: string;
  avgTimeBetweenGifts: number | null;
  burstDetected: boolean;
  burstDescription: string | null;
  longestGapDays: number;
  streakDays: number;
  giftFrequency: string;
  activeDaysPct: number;
}

export interface GiftAnalysis {
  sweetSpot: number;
  optimalAsk: number;
  medianToMeanRatio: number;
  standardDeviation: number;
  coefficientOfVariation: number;
  upgradePool: number;
  upgradeRevenuePotential: number;
  percentile25: number;
  percentile75: number;
  iqr: number;
  giftEfficiency: number;
}

export interface DonorSegment {
  label: string;
  count: number;
  revenue: number;
  avgGift: number;
  pctOfDonors: number;
  pctOfRevenue: number;
}

export interface DonorLifecycle {
  champions: DonorSegment;
  regulars: DonorSegment;
  newDonors: DonorSegment;
  atRisk: DonorSegment;
  oneTimers: DonorSegment;
}

export interface Benchmark {
  metric: string;
  yours: number | string;
  industry: number | string;
  delta: number;
  verdict: 'above' | 'at' | 'below';
  insight: string;
}

export interface CampaignAnalysis {
  sentiment: Sentiment;
  seed: number;
  pct: number;
  remaining: number;
  timeline: TimelineInfo;
  pace: PaceInfo;
  donors: DonorInfo;
  momentum: MomentumInfo;
  risks: RiskSignal[];
  opportunities: Opportunity[];
  scenarios: Scenario[];
  healthScore: HealthScore;
  givingPatterns: GivingPatterns;
  giftAnalysis: GiftAnalysis;
  donorLifecycle: DonorLifecycle;
  benchmarks: Benchmark[];
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function daysSince(dateStr: string): number {
  return Math.max(0, Math.ceil((Date.now() - new Date(dateStr).getTime()) / DAY_MS));
}

function num(v: unknown): number {
  const n = Number(v);
  return isNaN(n) || !isFinite(n) ? 0 : n;
}

function computeMedian(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

// ─── Vocabulary Engine ───────────────────────────────────────────────────────

function seedHash(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

export function pick<T>(seed: number, arr: readonly T[], offset = 0): T {
  return arr[(seed + offset) % arr.length];
}

export const V = {
  raised: ['raised', 'secured', 'generated', 'mobilized', 'brought in'] as const,
  donors: ['donors', 'contributors', 'supporters', 'backers'] as const,
  goal: ['goal', 'target', 'objective'] as const,
  closed: ['closed', 'wrapped up', 'concluded', 'finished'] as const,
  exceeded: ['exceeding', 'surpassing', 'beating', 'outpacing'] as const,
  reaching: ['reaching', 'hitting', 'crossing', 'passing'] as const,
  connector: [
    'What stands out is',
    'Looking at the trajectory,',
    'Notably,',
    'The data shows',
    'What\'s worth noting:',
    'Digging into the numbers,',
  ] as const,
  insight: [
    'This suggests',
    'This indicates',
    'This points to',
    'That means',
    'The implication:',
  ] as const,
  given: [
    'Given that',
    'Considering',
    'Since',
    'Factoring in that',
  ] as const,
  while: [
    'While',
    'Although',
    'Even as',
  ] as const,
  strong: ['impressive', 'strong', 'notable', 'significant'] as const,
  pace: ['pace', 'velocity', 'rate', 'cadence'] as const,
  ahead: ['ahead of schedule', 'outpacing expectations', 'running ahead', 'tracking above plan'] as const,
  behind: ['behind pace', 'trailing the required rate', 'falling short of the needed velocity', 'lagging behind target'] as const,
  broad: ['well-diversified', 'healthily distributed', 'broadly spread', 'balanced'] as const,
  concentrated: ['heavily concentrated', 'top-heavy', 'reliant on a few', 'narrowly concentrated'] as const,
  healthy: ['healthy', 'solid', 'robust', 'well-positioned'] as const,
  concerning_adj: ['concerning', 'worrying', 'problematic', 'needs attention'] as const,
  pattern: ['pattern', 'trend', 'behavior', 'dynamic'] as const,
  suggest: ['suggests', 'indicates', 'points to', 'reveals'] as const,
  opportunity: ['opportunity', 'opening', 'potential', 'untapped area'] as const,
  retention: ['retention', 'loyalty', 'stickiness', 'repeat engagement'] as const,
  growing: ['growing', 'expanding', 'building', 'strengthening'] as const,
  declining: ['declining', 'weakening', 'eroding', 'fading'] as const,
  effectively: ['effectively', 'efficiently', 'successfully', 'productively'] as const,
} as const;

// ─── Timeline ─────────────────────────────────────────────────────────────────

function computeTimeline(c: CampaignInput): TimelineInfo {
  const now = Date.now();
  const start = c.startDate ? new Date(c.startDate).getTime() : now;
  const end = c.endDate ? new Date(c.endDate).getTime() : null;

  const daysActive = Math.max(1, Math.ceil((now - start) / DAY_MS));
  const daysRemaining = end !== null ? Math.max(0, Math.ceil((end - now) / DAY_MS)) : null;
  const totalDuration = end !== null ? Math.max(1, Math.ceil((end - start) / DAY_MS)) : null;
  const timePct = totalDuration
    ? Math.min(100, ((totalDuration - (daysRemaining ?? 0)) / totalDuration) * 100)
    : null;

  return { daysActive, daysRemaining, totalDuration, timePct, isOverdue: end ? now > end : false };
}

// ─── Sparkline ────────────────────────────────────────────────────────────────

export function computeSparklineData(donations: DonationInput[], daysActive: number): SparklinePoint[] {
  const days = Math.max(1, Math.min(daysActive, 90));
  const now = Date.now();
  const buckets: SparklinePoint[] = Array.from({ length: days }, (_, i) => ({ day: i, amount: 0, count: 0 }));

  for (const d of donations) {
    const daysAgo = Math.floor((now - new Date(d.date).getTime()) / DAY_MS);
    if (daysAgo >= 0 && daysAgo < days) {
      const idx = days - 1 - daysAgo;
      buckets[idx].amount += num(d.amount);
      buckets[idx].count += 1;
    }
  }
  return buckets;
}

// ─── Pace ─────────────────────────────────────────────────────────────────────

function computePace(c: CampaignInput, donations: DonationInput[], t: TimelineInfo): PaceInfo {
  const raised = num(c.raisedAmount);
  const goal = num(c.goalAmount);
  const dailyVelocity = t.daysActive > 0 ? raised / t.daysActive : 0;
  const weeklyVelocity = dailyVelocity * 7;
  const donationsPerDay = t.daysActive > 0 ? donations.length / t.daysActive : 0;

  const remaining = Math.max(0, goal - raised);
  const requiredDaily =
    t.daysRemaining !== null && t.daysRemaining > 0 ? remaining / t.daysRemaining : null;

  const projectedTotal =
    t.daysRemaining !== null ? raised + dailyVelocity * t.daysRemaining : null;
  const projectedGap = projectedTotal !== null ? goal - projectedTotal : null;

  const daysToGoal = dailyVelocity > 0 && remaining > 0 ? remaining / dailyVelocity : null;
  const projectedCompletionDate =
    daysToGoal !== null && daysToGoal <= 3650 // Cap at 10 years
      ? new Date(Date.now() + daysToGoal * DAY_MS)
      : null;

  const onTrack = requiredDaily !== null
    ? dailyVelocity >= requiredDaily * 0.9
    : t.isOverdue && num(c.goalAmount) > 0 && raised < num(c.goalAmount)
      ? false
      : true;

  const thisWeek = donations.filter((d) => daysSince(d.date) <= 7);
  const lastWeek = donations.filter((d) => daysSince(d.date) > 7 && daysSince(d.date) <= 14);
  const thisWeekAmount = thisWeek.reduce((s, d) => s + num(d.amount), 0);
  const thisWeekCount = thisWeek.length;
  const lastWeekAmount = lastWeek.reduce((s, d) => s + num(d.amount), 0);
  const lastWeekCount = lastWeek.length;
  const isFirstWeek = t.daysActive <= 7;
  const velocityChangePct =
    lastWeekAmount > 0 ? ((thisWeekAmount - lastWeekAmount) / lastWeekAmount) * 100 : 0;

  const trend: Trend = isFirstWeek
    ? 'stable'
    : velocityChangePct > 10 ? 'rising' : velocityChangePct < -10 ? 'falling' : 'stable';

  return {
    dailyVelocity,
    weeklyVelocity,
    requiredDaily,
    projectedTotal,
    projectedGap,
    projectedCompletionDate,
    onTrack,
    thisWeekAmount,
    thisWeekCount,
    lastWeekAmount,
    lastWeekCount,
    velocityChangePct,
    trend,
    donationsPerDay,
    isFirstWeek,
  };
}

// ─── Donors ───────────────────────────────────────────────────────────────────

function computeDonors(c: CampaignInput, donations: DonationInput[]): DonorInfo {
  const empty: DonorInfo = {
    unique: 0,
    repeatCount: 0,
    repeatPct: 0,
    avgGift: 0,
    medianGift: 0,
    largest: { amount: 0, donor: 'N/A' },
    smallest: { amount: 0, donor: 'N/A' },
    topConcentrationPct: 0,
    newThisWeek: 0,
    totalGifts: 0,
    giftsPerDonor: 0,
    repeatDonorRevenuePct: 0,
    firstTimerAvg: 0,
    repeaterAvg: 0,
    topBucket: null,
    buckets: [],
  };

  if (!donations.length) return empty;

  // Normalize amounts
  const normalized = donations.map((d) => ({ ...d, amount: num(d.amount) }));

  const byDonor = new Map<string, typeof normalized>();
  for (const d of normalized) {
    const list = byDonor.get(d.donorName) || [];
    list.push(d);
    byDonor.set(d.donorName, list);
  }

  const unique = byDonor.size;
  const repeatCount = [...byDonor.values()].filter((v) => v.length > 1).length;
  const repeatPct = unique > 0 ? (repeatCount / unique) * 100 : 0;
  const totalGifts = normalized.length;
  const giftsPerDonor = unique > 0 ? totalGifts / unique : 0;

  const amounts = normalized.map((d) => d.amount);
  const sum = amounts.reduce((s, a) => s + a, 0);
  const avgGift = amounts.length > 0 ? sum / amounts.length : 0;
  const medianGift = computeMedian(amounts);

  const sorted = [...normalized].sort((a, b) => b.amount - a.amount);
  const largest = { amount: sorted[0].amount, donor: sorted[0].donorName };
  const smallest = {
    amount: sorted[sorted.length - 1].amount,
    donor: sorted[sorted.length - 1].donorName,
  };

  // Concentration — only meaningful with 5+ donors
  const raised = num(c.raisedAmount) || sum;
  let topConcentrationPct = 0;
  if (unique >= 5) {
    // Aggregate by donor, then take top 10%
    const donorTotals = [...byDonor.entries()]
      .map(([, ds]) => ds.reduce((s, d) => s + d.amount, 0))
      .sort((a, b) => b - a);
    const top10Count = Math.max(1, Math.ceil(donorTotals.length * 0.1));
    const top10Total = donorTotals.slice(0, top10Count).reduce((s, v) => s + v, 0);
    topConcentrationPct = raised > 0 ? (top10Total / raised) * 100 : 0;
  } else if (unique >= 2) {
    // With few donors, show largest donor's share instead
    const largestDonorTotal = byDonor.get(largest.donor)?.reduce((s, d) => s + d.amount, 0) ?? 0;
    topConcentrationPct = raised > 0 ? (largestDonorTotal / raised) * 100 : 0;
  } else if (unique === 1) {
    topConcentrationPct = 100;
  }

  // New donors this week
  const newThisWeek = [...byDonor.entries()].filter(([, ds]) => {
    const earliest = ds.reduce(
      (min, d) => {
        const dt = new Date(d.date);
        return dt < min ? dt : min;
      },
      new Date()
    );
    return daysSince(earliest.toISOString()) <= 7;
  }).length;

  // Gift buckets
  const bucketDefs = [
    { label: 'Micro', range: 'Under $50', min: 0, max: 50 },
    { label: 'Small', range: '$50 – $250', min: 50, max: 250 },
    { label: 'Mid-Range', range: '$250 – $1K', min: 250, max: 1000 },
    { label: 'Major', range: '$1K – $5K', min: 1000, max: 5000 },
    { label: 'Transformational', range: '$5K+', min: 5000, max: Infinity },
  ];
  const total = raised || 1;
  const buckets = bucketDefs
    .map((b) => {
      const matching = normalized.filter((d) => d.amount >= b.min && d.amount < b.max);
      const amount = matching.reduce((s, d) => s + d.amount, 0);
      return {
        label: b.label,
        range: b.range,
        count: matching.length,
        amount,
        pct: (amount / total) * 100,
      };
    })
    .filter((b) => b.count > 0);

  // Repeat vs first-timer revenue split
  let repeatRevenue = 0;
  let firstTimerRevenue = 0;
  let repeaterGiftCount = 0;
  let firstTimerGiftCount = 0;
  for (const [, ds] of byDonor) {
    const donorTotal = ds.reduce((acc, d) => acc + d.amount, 0);
    if (ds.length > 1) {
      repeatRevenue += donorTotal;
      repeaterGiftCount += ds.length;
    } else {
      firstTimerRevenue += donorTotal;
      firstTimerGiftCount += ds.length;
    }
  }
  const repeatDonorRevenuePct = sum > 0 ? (repeatRevenue / sum) * 100 : 0;
  const firstTimerAvg = firstTimerGiftCount > 0 ? firstTimerRevenue / firstTimerGiftCount : 0;
  const repeaterAvg = repeaterGiftCount > 0 ? repeatRevenue / repeaterGiftCount : 0;

  // Top contributing bucket
  const topBucket = buckets.length > 0
    ? buckets.reduce((best, b) => (b.amount > best.amount ? b : best))
    : null;

  return {
    unique,
    repeatCount,
    repeatPct,
    avgGift,
    medianGift,
    largest,
    smallest,
    topConcentrationPct,
    newThisWeek,
    totalGifts,
    giftsPerDonor,
    repeatDonorRevenuePct,
    firstTimerAvg,
    repeaterAvg,
    topBucket: topBucket ? { label: topBucket.label, pct: topBucket.pct } : null,
    buckets,
  };
}

// ─── Momentum Score ───────────────────────────────────────────────────────────

function computeMomentum(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo
): MomentumInfo {
  const factors: MomentumInfo['factors'] = [];
  let score = 50;

  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;

  // ─── Draft: readiness assessment ───
  if (c.status === 'draft') {
    const hasGoal = num(c.goalAmount) > 0;
    const hasDate = !!c.endDate;
    const hasStart = !!c.startDate;
    score = 0;

    factors.push({
      label: 'Goal set',
      impact: hasGoal ? 'positive' : 'negative',
      value: hasGoal ? `$${num(c.goalAmount).toLocaleString()} target` : 'No goal amount set',
    });
    if (hasGoal) score += 30;

    factors.push({
      label: 'Start date',
      impact: hasStart ? 'positive' : 'neutral',
      value: hasStart ? 'Scheduled' : 'Not set — will start on launch',
    });
    if (hasStart) score += 10;

    factors.push({
      label: 'End date',
      impact: hasDate ? 'positive' : 'negative',
      value: hasDate ? `${timeline.totalDuration ?? '?'}-day campaign window` : 'No deadline — consider adding one for urgency',
    });
    if (hasDate) score += 20;

    factors.push({
      label: 'Launch readiness',
      impact: hasGoal && hasDate ? 'positive' : 'neutral',
      value: hasGoal && hasDate ? 'Ready to launch' : 'Set goal and deadline before launching',
    });
    if (hasGoal && hasDate) score += 20;

    score = Math.max(0, Math.min(100, score));
    return { score, trend: 'stable', label: score >= 60 ? 'Ready' : 'Needs setup', factors };
  }

  // ─── Completed: retrospective assessment ───
  if (c.status === 'completed') {
    const hitGoal = pct >= 100;
    const avgGift = donors.avgGift;
    const diversified = donors.unique >= 5 && donors.topConcentrationPct < 50;

    score = hitGoal ? 85 : Math.min(80, Math.round(pct * 0.8));

    factors.push({
      label: 'Goal achievement',
      impact: hitGoal ? 'positive' : pct >= 80 ? 'neutral' : 'negative',
      value: hitGoal ? `Exceeded goal (${pct.toFixed(0)}%)` : `Reached ${pct.toFixed(0)}% of goal`,
    });

    factors.push({
      label: 'Donor participation',
      impact: donors.unique >= 10 ? 'positive' : donors.unique >= 3 ? 'neutral' : 'negative',
      value: `${donors.unique} donor${donors.unique !== 1 ? 's' : ''} contributed`,
    });

    if (avgGift > 0) {
      factors.push({
        label: 'Gift quality',
        impact: 'neutral',
        value: `$${Math.round(avgGift).toLocaleString()} average gift`,
      });
    }

    if (donors.unique >= 5) {
      factors.push({
        label: 'Donor diversity',
        impact: diversified ? 'positive' : 'negative',
        value: diversified ? 'Well-diversified donor base' : `Top 10% gave ${donors.topConcentrationPct.toFixed(0)}% of total`,
      });
    }

    factors.push({
      label: 'Repeat donors',
      impact: donors.repeatPct >= 20 ? 'positive' : donors.repeatPct > 0 ? 'neutral' : 'negative',
      value: donors.repeatCount > 0 ? `${donors.repeatPct.toFixed(0)}% gave more than once` : 'No repeat donors',
    });

    score = Math.max(0, Math.min(100, score));
    const label = score >= 80 ? 'Strong finish' : score >= 60 ? 'Solid campaign' : 'Mixed results';
    return { score, trend: 'stable', label, factors };
  }

  // ─── Active / Paused: live assessment ───

  // Factor 1: Goal progress vs time progress (±20)
  if (timeline.timePct !== null && timeline.timePct > 0) {
    const progressRatio = pct / Math.max(1, timeline.timePct);
    const progressDelta = Math.min(20, Math.max(-20, (progressRatio - 1) * 20));
    score += progressDelta;
    factors.push({
      label: 'Goal pace',
      impact: progressRatio >= 0.9 ? 'positive' : progressRatio >= 0.7 ? 'neutral' : 'negative',
      value:
        progressRatio >= 1
          ? 'Ahead of schedule'
          : progressRatio >= 0.8
            ? 'Slightly behind expected pace'
            : `At ${(progressRatio * 100).toFixed(0)}% of expected pace`,
    });
  } else if (donors.unique > 0) {
    // No deadline — assess on absolute progress
    factors.push({
      label: 'Progress',
      impact: pct >= 50 ? 'positive' : pct >= 20 ? 'neutral' : 'negative',
      value: `${pct.toFixed(1)}% of goal (no deadline set)`,
    });
    score += pct >= 50 ? 15 : pct >= 20 ? 5 : -5;
  }

  // Factor 2: Velocity trend (±15)
  if (c.status === 'paused') {
    score -= 15;
    factors.push({
      label: 'Campaign status',
      impact: 'negative',
      value: 'Paused — no new donations being accepted',
    });
  } else if (pace.lastWeekAmount > 0 || pace.thisWeekAmount > 0) {
    const velDelta = pace.isFirstWeek ? 0 : Math.min(15, Math.max(-15, pace.velocityChangePct * 0.3));
    score += velDelta;
    factors.push({
      label: 'Weekly velocity',
      impact:
        pace.isFirstWeek ? 'neutral' :
        pace.trend === 'rising' ? 'positive' : pace.trend === 'stable' ? 'neutral' : 'negative',
      value:
        pace.isFirstWeek
          ? 'First week — establishing baseline'
          : pace.trend === 'rising'
            ? `Up ${pace.velocityChangePct.toFixed(0)}% from last week`
            : pace.trend === 'falling'
              ? `Down ${Math.abs(pace.velocityChangePct).toFixed(0)}% from last week`
              : 'Holding steady week-over-week',
    });
  } else if (donors.unique === 0) {
    score -= 10;
    factors.push({
      label: 'Donations',
      impact: 'negative',
      value: 'No donations received yet',
    });
  }

  // Factor 3: Donor diversity (±10)
  if (donors.unique >= 5) {
    const concScore =
      donors.topConcentrationPct < 40 ? 10 : donors.topConcentrationPct < 60 ? 5 : -5;
    score += concScore;
    factors.push({
      label: 'Donor diversity',
      impact: concScore >= 5 ? 'positive' : concScore >= 0 ? 'neutral' : 'negative',
      value:
        donors.topConcentrationPct < 40
          ? 'Well-diversified donor base'
          : `Top 10% contribute ${donors.topConcentrationPct.toFixed(0)}% of total`,
    });
  } else if (donors.unique >= 2) {
    factors.push({
      label: 'Donor base',
      impact: 'neutral',
      value: `${donors.unique} donors so far — still building`,
    });
  } else if (donors.unique === 1) {
    score -= 5;
    factors.push({
      label: 'Donor base',
      impact: 'negative',
      value: 'Single donor — critical to broaden reach',
    });
  }

  // Factor 4: Recent activity (±10)
  if (c.status !== 'paused') {
    if (pace.thisWeekCount > 0) {
      score += 10;
      factors.push({
        label: 'Recent activity',
        impact: 'positive',
        value: `${pace.thisWeekCount} donation${pace.thisWeekCount !== 1 ? 's' : ''} this week ($${pace.thisWeekAmount.toLocaleString()})`,
      });
    } else if (donors.unique > 0) {
      score -= 10;
      factors.push({
        label: 'Recent activity',
        impact: 'negative',
        value: 'No new donations in the past 7 days',
      });
    }
  }

  // Factor 5: Donor acquisition (±5)
  if (donors.newThisWeek > 0) {
    score += 5;
    factors.push({
      label: 'New donors',
      impact: 'positive',
      value: `${donors.newThisWeek} new donor${donors.newThisWeek > 1 ? 's' : ''} acquired this week`,
    });
  } else if (donors.unique > 0 && c.status !== 'paused') {
    score -= 3;
    factors.push({
      label: 'New donors',
      impact: 'negative',
      value: 'No new donor acquisition this week',
    });
  }

  score = Math.max(0, Math.min(100, Math.round(score)));

  const trend: Trend =
    pace.trend === 'rising' && score >= 60
      ? 'rising'
      : pace.trend === 'falling' || score < 40
        ? 'falling'
        : 'stable';

  const label =
    score >= 80
      ? 'Excellent'
      : score >= 65
        ? 'Strong'
        : score >= 50
          ? 'Steady'
          : score >= 35
            ? 'Needs attention'
            : 'At risk';

  return { score, trend, label, factors };
}

// ─── Risks ────────────────────────────────────────────────────────────────────

function detectRisks(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo
): RiskSignal[] {
  const risks: RiskSignal[] = [];
  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;

  // ─── Draft: setup risks ───
  if (c.status === 'draft') {
    if (num(c.goalAmount) === 0) {
      risks.push({
        severity: 'high',
        title: 'No goal amount set',
        detail: 'A campaign without a clear goal can\'t track progress or create urgency. Set a specific, achievable fundraising target.',
      });
    }
    if (!c.endDate) {
      risks.push({
        severity: 'medium',
        title: 'No deadline',
        detail: 'Open-ended campaigns lose urgency. Setting a deadline drives donor action and enables pace tracking.',
      });
    }
    return risks;
  }

  // ─── Completed: retrospective risks (lessons learned) ───
  if (c.status === 'completed') {
    if (pct < 80) {
      risks.push({
        severity: 'medium',
        title: 'Below goal',
        detail: `Campaign closed at ${pct.toFixed(0)}% of goal. Consider what outreach or timing changes could improve results for future campaigns.`,
      });
    }
    if (donors.unique >= 5 && donors.topConcentrationPct > 50) {
      risks.push({
        severity: 'low',
        title: 'High concentration (retrospective)',
        detail: `Top 10% of donors contributed ${donors.topConcentrationPct.toFixed(0)}% of total. Future campaigns should aim for broader donor engagement.`,
      });
    }
    return risks;
  }

  // ─── Active / Paused: live risks ───

  // Concentration — only meaningful with enough donors
  if (donors.unique >= 5 && donors.topConcentrationPct > 60) {
    risks.push({
      severity: 'high',
      title: 'High donor concentration',
      detail: `Your top 10% of donors account for ${donors.topConcentrationPct.toFixed(0)}% of all funds raised. If any major donor disengages, campaign revenue could drop significantly. Prioritize broadening outreach.`,
    });
  } else if (donors.unique >= 5 && donors.topConcentrationPct > 45) {
    risks.push({
      severity: 'medium',
      title: 'Moderate donor concentration',
      detail: `Top 10% of donors contribute ${donors.topConcentrationPct.toFixed(0)}% of total. This is manageable but worth monitoring as the campaign scales.`,
    });
  }

  // Velocity decline
  if (pace.trend === 'falling' && pace.velocityChangePct < -25) {
    risks.push({
      severity: 'high',
      title: 'Sharp velocity decline',
      detail: `Donation volume dropped ${Math.abs(pace.velocityChangePct).toFixed(0)}% this week versus last. This rate of decline, if it continues, will significantly reduce the projected outcome. Consider an immediate outreach push.`,
    });
  } else if (pace.trend === 'falling' && pace.velocityChangePct < -10) {
    risks.push({
      severity: 'medium',
      title: 'Velocity slowing',
      detail: `Week-over-week donation volume is down ${Math.abs(pace.velocityChangePct).toFixed(0)}%. Not critical yet, but sustained decline will affect projections.`,
    });
  }

  // Deadline pressure
  if (timeline.isOverdue && c.status === 'active') {
    risks.push({
      severity: 'high',
      title: 'Past deadline',
      detail: 'The campaign end date has passed but the campaign is still active. Either extend the deadline or mark it complete to maintain credibility with donors.',
    });
  } else if (timeline.daysRemaining !== null && timeline.daysRemaining <= 7 && pct < 80) {
    risks.push({
      severity: 'high',
      title: 'Final week with significant gap',
      detail: `Only ${timeline.daysRemaining} day${timeline.daysRemaining !== 1 ? 's' : ''} remain and the campaign is at ${pct.toFixed(0)}% of goal. Closing the remaining ${(100 - pct).toFixed(0)}% in this timeframe requires a substantial acceleration.`,
    });
  } else if (timeline.daysRemaining !== null && timeline.daysRemaining <= 14 && pct < 60) {
    risks.push({
      severity: 'high',
      title: 'Deadline approaching — behind pace',
      detail: `${timeline.daysRemaining} days left at only ${pct.toFixed(0)}% of goal. Current trajectory suggests a significant shortfall. Consider extending the deadline or launching an urgency campaign.`,
    });
  }

  // Stagnation
  if (pace.thisWeekCount === 0 && c.status === 'active' && donors.unique > 0) {
    risks.push({
      severity: 'medium',
      title: 'No recent activity',
      detail: 'No donations received in the past 7 days. Campaign may be losing visibility. Consider a reminder email or social media push.',
    });
  }

  // No donors yet
  if (donors.unique === 0 && c.status === 'active') {
    risks.push({
      severity: 'medium',
      title: 'No donors yet',
      detail: 'Campaign is live but hasn\'t received any donations. Share the campaign link and send outreach to your donor base.',
    });
  }

  // Low average gift with high donor count
  if (donors.unique >= 10 && donors.avgGift > 0 && num(c.goalAmount) > 0 && donors.avgGift < num(c.goalAmount) * 0.005) {
    risks.push({
      severity: 'low',
      title: 'Low average gift relative to goal',
      detail: `At ${donors.avgGift.toLocaleString(undefined, { style: 'currency', currency: 'USD' })} per gift, you would need ${Math.ceil(num(c.goalAmount) / donors.avgGift)} total donations to reach goal. Consider cultivating larger gifts.`,
    });
  }

  return risks;
}

// ─── Opportunities ────────────────────────────────────────────────────────────

function detectOpportunities(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo
): Opportunity[] {
  const opps: Opportunity[] = [];
  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;
  const remaining = Math.max(0, num(c.goalAmount) - num(c.raisedAmount));

  // ─── Draft: pre-launch recommendations ───
  if (c.status === 'draft') {
    opps.push({
      impact: 'high',
      title: 'Prepare launch communications',
      detail: 'Draft your launch email and social posts before going live. Campaigns that launch with a coordinated push raise 40% more in their first week.',
      actionLabel: 'Draft launch email',
    });
    if (!c.endDate) {
      opps.push({
        impact: 'high',
        title: 'Set a campaign deadline',
        detail: 'Campaigns with deadlines create urgency and consistently outperform open-ended ones. A 30-60 day window works well for most campaigns.',
      });
    }
    if (num(c.goalAmount) > 0) {
      opps.push({
        impact: 'medium',
        title: 'Identify lead donors',
        detail: `To reach your $${num(c.goalAmount).toLocaleString()} goal, identify 3-5 potential major donors who could seed the campaign with early gifts. Early momentum attracts more donors.`,
      });
    }
    return opps;
  }

  // ─── Completed: retrospective recommendations ───
  if (c.status === 'completed') {
    opps.push({
      impact: 'high',
      title: 'Send impact report',
      detail: `Your ${donors.unique} donors contributed to this campaign. Send an impact report showing how their donations will be used — this is the #1 driver of future giving.`,
      actionLabel: 'Draft impact report',
    });
    if (donors.repeatPct < 30 && donors.unique >= 3) {
      opps.push({
        impact: 'high',
        title: 'Convert to recurring donors',
        detail: `Only ${donors.repeatPct.toFixed(0)}% of donors gave more than once. Ask first-time donors to set up a monthly recurring gift while the campaign is fresh.`,
        actionLabel: 'Draft recurring ask',
      });
    }
    if (pct >= 100) {
      opps.push({
        impact: 'medium',
        title: 'Launch a follow-up campaign',
        detail: 'This campaign exceeded its goal. Capitalize on momentum by launching a related follow-up campaign while donor engagement is high.',
      });
    }
    return opps;
  }

  // ─── Paused: resume recommendations ───
  if (c.status === 'paused') {
    opps.push({
      impact: 'high',
      title: 'Resume with an update',
      detail: `The campaign is paused at ${pct.toFixed(0)}%. When you resume, pair it with a progress update to re-engage your ${donors.unique} existing donors.`,
      actionLabel: 'Draft resume update',
    });
    if (timeline.daysRemaining !== null && timeline.daysRemaining < 14) {
      opps.push({
        impact: 'high',
        title: 'Extend the deadline',
        detail: `Only ${timeline.daysRemaining} days remain on the original deadline. Extending it gives more time to close the gap after the pause.`,
      });
    }
    return opps;
  }

  // ─── Active: live recommendations ───

  // Milestone communications
  const milestones = [25, 50, 75, 90];
  for (const m of milestones) {
    if (pct >= m && pct < m + 10) {
      opps.push({
        impact: 'high',
        title: `${m}% milestone — communicate it`,
        detail: `You've crossed the ${m}% mark. Sharing this progress with your ${donors.unique} donors creates social proof and urgency. Milestone updates typically drive 15-20% more engagement than regular updates.`,
        actionLabel: 'Draft milestone update',
      });
      break;
    }
  }

  // Goal exceeded
  if (pct >= 100 && c.status === 'active') {
    opps.push({
      impact: 'high',
      title: 'Goal exceeded — set a stretch target',
      detail: 'You\'ve surpassed your original goal. Publicly announcing a stretch goal capitalizes on momentum and signals ambition to donors who may give again.',
      actionLabel: 'Set stretch goal',
    });
  }

  // Close to goal — major donor push
  if (
    remaining > 0 &&
    remaining <= donors.largest.amount * 5 &&
    pct >= 65 &&
    donors.unique >= 3
  ) {
    opps.push({
      impact: 'high',
      title: 'Close to goal — targeted major ask',
      detail: `Only $${remaining.toLocaleString()} remaining. A focused ask to your top donors could close this gap quickly. Your largest single gift so far is $${donors.largest.amount.toLocaleString()}.`,
      actionLabel: 'Draft major donor ask',
    });
  }

  // Re-engagement for low repeat rate
  if (donors.repeatPct < 15 && donors.unique >= 5) {
    opps.push({
      impact: 'high',
      title: 'Untapped repeat giving potential',
      detail: `Only ${donors.repeatPct.toFixed(0)}% of donors have given more than once. A personalized follow-up to first-time donors could significantly boost repeat contributions. Even a 10% conversion to repeat donors would add measurable revenue.`,
      actionLabel: 'Draft re-engagement email',
    });
  }

  // Momentum building
  if (pace.trend === 'rising' && pace.velocityChangePct > 15) {
    opps.push({
      impact: 'medium',
      title: 'Capitalize on rising momentum',
      detail: `Donation velocity is up ${pace.velocityChangePct.toFixed(0)}% this week. This is the best time to amplify — share a progress update on social media while engagement is hot.`,
      actionLabel: 'Draft social update',
    });
  }

  // Gift gap opportunity
  if (donors.avgGift > 0 && donors.medianGift > 0 && donors.medianGift < donors.avgGift * 0.6 && donors.unique >= 5) {
    opps.push({
      impact: 'medium',
      title: 'Gift amount optimization',
      detail: `Your median gift ($${Math.round(donors.medianGift).toLocaleString()}) is significantly below your average ($${Math.round(donors.avgGift).toLocaleString()}). Suggesting specific gift amounts (e.g., $${Math.round(donors.avgGift * 0.8).toLocaleString()}) on your donation page could lift mid-range giving.`,
    });
  }

  // New donor stall
  if (donors.newThisWeek === 0 && donors.unique > 0 && c.status === 'active') {
    opps.push({
      impact: 'medium',
      title: 'Expand donor acquisition',
      detail: 'No new donors this week — all recent activity came from existing supporters. Consider partnering with aligned organizations or expanding social reach to bring in fresh donors.',
    });
  }

  // No end date — suggest adding one
  if (!c.endDate && c.status === 'active' && pct < 100) {
    opps.push({
      impact: 'low',
      title: 'Add a campaign deadline',
      detail: 'Campaigns with a clear end date create urgency. Setting a deadline enables pace tracking, scenario projections, and urgency-driven communications.',
    });
  }

  return opps;
}

// ─── Scenarios ────────────────────────────────────────────────────────────────

function projectScenarios(c: CampaignInput, pace: PaceInfo, timeline: TimelineInfo): Scenario[] {
  const scenarios: Scenario[] = [];
  const goal = num(c.goalAmount);
  if (goal <= 0) return scenarios;
  const raised = num(c.raisedAmount);

  // ─── Draft: feasibility scenarios ───
  if (c.status === 'draft') {
    if (timeline.totalDuration && timeline.totalDuration > 0) {
      const requiredDaily = goal / timeline.totalDuration;
      scenarios.push({
        label: 'Required daily pace',
        description: `$${Math.round(requiredDaily).toLocaleString()}/day over ${timeline.totalDuration} days`,
        projected: goal,
        vsGoalPct: 100,
        tag: 'likely',
      });
      // Conservative: 60% of required
      scenarios.push({
        label: 'Conservative estimate',
        description: 'If you achieve 60% of required daily pace',
        projected: Math.round(goal * 0.6),
        vsGoalPct: 60,
        tag: 'possible',
      });
      // With matching
      scenarios.push({
        label: 'With gift matching',
        description: 'A matching partner doubles all donations',
        projected: goal,
        vsGoalPct: 100,
        tag: 'stretch',
      });
    }
    return scenarios;
  }

  // ─── Completed: retrospective comparison ───
  if (c.status === 'completed') {
    scenarios.push({
      label: 'Final result',
      description: `Raised over ${timeline.daysActive} days`,
      projected: Math.round(raised),
      vsGoalPct: (raised / goal) * 100,
      tag: raised >= goal ? 'likely' : 'possible',
    });
    if (raised < goal) {
      // What if extended 2 more weeks?
      const extrapolated = raised + pace.dailyVelocity * 14;
      scenarios.push({
        label: 'If extended 2 weeks',
        description: 'What the result could have been with 14 more days',
        projected: Math.round(extrapolated),
        vsGoalPct: (extrapolated / goal) * 100,
        tag: 'possible',
      });
    }
    if (raised >= goal && pace.dailyVelocity > 0) {
      // What if stretch goal was set
      const stretch = raised * 1.25;
      scenarios.push({
        label: 'With 125% stretch goal',
        description: 'If a stretch target had been set',
        projected: Math.round(stretch),
        vsGoalPct: (stretch / (goal * 1.25)) * 100,
        tag: 'stretch',
      });
    }
    return scenarios;
  }

  if (pace.dailyVelocity <= 0) return scenarios;

  // Always show current trajectory (even without end date)
  if (timeline.daysRemaining !== null && timeline.daysRemaining > 0) {
    const currentTotal = raised + pace.dailyVelocity * timeline.daysRemaining;
    scenarios.push({
      label: 'Current trajectory',
      description: `Maintain $${Math.round(pace.dailyVelocity).toLocaleString()}/day for ${timeline.daysRemaining} days`,
      projected: Math.round(currentTotal),
      vsGoalPct: (currentTotal / goal) * 100,
      tag: 'likely',
    });

    // Accelerated
    const boosted = raised + pace.dailyVelocity * 1.3 * timeline.daysRemaining;
    scenarios.push({
      label: 'With outreach push',
      description: 'Email + social campaign drives 30% velocity increase',
      projected: Math.round(boosted),
      vsGoalPct: (boosted / goal) * 100,
      tag: 'possible',
    });

    // Extended
    const extended = raised + pace.dailyVelocity * (timeline.daysRemaining + 14);
    scenarios.push({
      label: 'Extend 2 weeks',
      description: 'Push deadline out 14 days at current velocity',
      projected: Math.round(extended),
      vsGoalPct: (extended / goal) * 100,
      tag: 'possible',
    });

    // Matching
    const futureAtCurrent = pace.dailyVelocity * timeline.daysRemaining;
    const matched = raised + futureAtCurrent * 2;
    scenarios.push({
      label: 'With gift matching',
      description: 'A matching partner doubles all future donations',
      projected: Math.round(matched),
      vsGoalPct: (matched / goal) * 100,
      tag: 'stretch',
    });
  } else {
    // No deadline — show time-based projections
    const remaining = Math.max(0, goal - raised);
    const daysToGoal = pace.dailyVelocity > 0 ? Math.ceil(remaining / pace.dailyVelocity) : null;

    if (daysToGoal !== null) {
      scenarios.push({
        label: 'At current pace',
        description: `Reach goal in ~${daysToGoal} day${daysToGoal !== 1 ? 's' : ''} at $${Math.round(pace.dailyVelocity).toLocaleString()}/day`,
        projected: goal,
        vsGoalPct: 100,
        tag: 'likely',
      });

      const boostedDays = pace.dailyVelocity > 0 ? Math.ceil(remaining / (pace.dailyVelocity * 1.3)) : null;
      if (boostedDays !== null) {
        scenarios.push({
          label: 'With 30% push',
          description: `Reach goal in ~${boostedDays} days with increased outreach`,
          projected: goal,
          vsGoalPct: 100,
          tag: 'possible',
        });
      }
    }

    // 30-day projection
    const in30 = raised + pace.dailyVelocity * 30;
    scenarios.push({
      label: '30-day projection',
      description: `Where you'll be in 30 days at current pace`,
      projected: Math.round(in30),
      vsGoalPct: (in30 / goal) * 100,
      tag: 'likely',
    });
  }

  return scenarios;
}

// ─── Health Score ─────────────────────────────────────────────────────────────

function computeHealthScore(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo,
  momentum: MomentumInfo
): HealthScore {
  // Pace score (0-100)
  let paceScore = 50;
  if (c.status === 'active') {
    if (pace.onTrack) paceScore = 80;
    else if (pace.requiredDaily !== null && pace.dailyVelocity > 0) {
      paceScore = Math.min(100, Math.round((pace.dailyVelocity / pace.requiredDaily) * 80));
    }
    if (pace.trend === 'rising') paceScore = Math.min(100, paceScore + 15);
    if (pace.trend === 'falling') paceScore = Math.max(0, paceScore - 15);
  } else if (c.status === 'completed') {
    const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 50;
    paceScore = Math.min(100, Math.round(pct));
  } else if (c.status === 'draft') {
    paceScore = timeline.totalDuration ? 60 : 30;
  }

  // Diversity score (0-100)
  let diversityScore = 50;
  if (donors.unique >= 10) {
    diversityScore = donors.topConcentrationPct < 30 ? 95 : donors.topConcentrationPct < 50 ? 75 : donors.topConcentrationPct < 70 ? 45 : 20;
  } else if (donors.unique >= 5) {
    diversityScore = donors.topConcentrationPct < 50 ? 70 : 40;
  } else if (donors.unique >= 2) {
    diversityScore = 35;
  } else if (donors.unique === 1) {
    diversityScore = 10;
  } else {
    diversityScore = 0;
  }

  // Engagement score (0-100)
  let engagementScore = 0;
  if (donors.unique > 0) {
    engagementScore += Math.min(40, donors.unique * 4);
    engagementScore += pace.thisWeekCount > 0 ? 30 : 0;
    engagementScore += donors.giftsPerDonor > 1.5 ? 30 : donors.giftsPerDonor > 1 ? 15 : 0;
  }
  engagementScore = Math.min(100, engagementScore);

  // Retention score (0-100)
  let retentionScore = 0;
  if (donors.unique >= 3) {
    retentionScore = Math.min(100, Math.round(donors.repeatPct * 2.5));
  } else if (donors.unique > 0) {
    retentionScore = donors.repeatCount > 0 ? 50 : 15;
  }

  // Growth score (0-100)
  let growthScore = 50;
  if (donors.newThisWeek > 0) {
    growthScore = Math.min(100, 50 + donors.newThisWeek * 10);
  } else if (donors.unique > 0 && c.status === 'active') {
    growthScore = 20;
  }
  if (pace.trend === 'rising') growthScore = Math.min(100, growthScore + 20);
  if (pace.trend === 'falling') growthScore = Math.max(0, growthScore - 20);

  const overall = Math.round(
    paceScore * 0.25 + diversityScore * 0.2 + engagementScore * 0.25 + retentionScore * 0.15 + growthScore * 0.15
  );

  return {
    overall: Math.min(100, Math.max(0, overall)),
    components: {
      pace: Math.min(100, Math.max(0, paceScore)),
      diversity: Math.min(100, Math.max(0, diversityScore)),
      engagement: Math.min(100, Math.max(0, engagementScore)),
      retention: Math.min(100, Math.max(0, retentionScore)),
      growth: Math.min(100, Math.max(0, growthScore)),
    },
  };
}

// ─── Giving Patterns ─────────────────────────────────────────────────────────

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function computeGivingPatterns(donations: DonationInput[], timeline: TimelineInfo): GivingPatterns {
  const empty: GivingPatterns = {
    dayOfWeek: DAY_NAMES.map((d, i) => ({ day: d, shortDay: SHORT_DAYS[i], count: 0, amount: 0, pctOfTotal: 0 })),
    peakDay: 'N/A',
    avgTimeBetweenGifts: null,
    burstDetected: false,
    burstDescription: null,
    longestGapDays: 0,
    streakDays: 0,
    giftFrequency: 'N/A',
    activeDaysPct: 0,
  };

  if (donations.length === 0) return empty;

  const totalAmount = donations.reduce((s, d) => s + num(d.amount), 0);

  // Day-of-week distribution
  const dowCounts = new Array(7).fill(0);
  const dowAmounts = new Array(7).fill(0);
  const sortedDates: number[] = [];

  for (const d of donations) {
    const dt = new Date(d.date);
    const dow = dt.getDay();
    dowCounts[dow]++;
    dowAmounts[dow] += num(d.amount);
    sortedDates.push(dt.getTime());
  }
  sortedDates.sort((a, b) => a - b);

  const dayOfWeek: DayPattern[] = DAY_NAMES.map((name, i) => ({
    day: name,
    shortDay: SHORT_DAYS[i],
    count: dowCounts[i],
    amount: dowAmounts[i],
    pctOfTotal: totalAmount > 0 ? (dowAmounts[i] / totalAmount) * 100 : 0,
  }));

  const peakIdx = dowAmounts.reduce((best: number, amt: number, i: number) => (amt > dowAmounts[best] ? i : best), 0);
  const peakDay = DAY_NAMES[peakIdx];

  // Time between gifts
  let avgTimeBetween: number | null = null;
  let longestGapDays = 0;
  if (sortedDates.length >= 2) {
    const gaps: number[] = [];
    for (let i = 1; i < sortedDates.length; i++) {
      const gap = (sortedDates[i] - sortedDates[i - 1]) / DAY_MS;
      gaps.push(gap);
      if (gap > longestGapDays) longestGapDays = gap;
    }
    avgTimeBetween = gaps.reduce((s, g) => s + g, 0) / gaps.length;
  }

  // Burst detection (3+ donations within 24h)
  let burstDetected = false;
  let burstDescription: string | null = null;
  if (sortedDates.length >= 3) {
    for (let i = 0; i <= sortedDates.length - 3; i++) {
      if ((sortedDates[i + 2] - sortedDates[i]) < DAY_MS) {
        burstDetected = true;
        const burstDate = new Date(sortedDates[i]);
        burstDescription = `3+ donations within 24 hours on ${burstDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
        break;
      }
    }
  }

  // Streak: consecutive days with donations
  const uniqueDays = new Set<string>();
  for (const ts of sortedDates) {
    uniqueDays.add(new Date(ts).toISOString().slice(0, 10));
  }
  const dayStrings = [...uniqueDays].sort();
  let maxStreak = 1;
  let currentStreak = 1;
  for (let i = 1; i < dayStrings.length; i++) {
    const prev = new Date(dayStrings[i - 1]).getTime();
    const curr = new Date(dayStrings[i]).getTime();
    if (curr - prev <= DAY_MS + 1000) {
      currentStreak++;
      if (currentStreak > maxStreak) maxStreak = currentStreak;
    } else {
      currentStreak = 1;
    }
  }

  const activeDaysPct = timeline.daysActive > 0 ? (uniqueDays.size / timeline.daysActive) * 100 : 0;

  let giftFrequency = 'N/A';
  if (avgTimeBetween !== null) {
    if (avgTimeBetween < 0.5) giftFrequency = 'Multiple per day';
    else if (avgTimeBetween < 1.5) giftFrequency = 'Daily';
    else if (avgTimeBetween < 3.5) giftFrequency = 'Every few days';
    else if (avgTimeBetween < 8) giftFrequency = 'Weekly';
    else if (avgTimeBetween < 20) giftFrequency = 'Bi-weekly';
    else giftFrequency = 'Sporadic';
  }

  return {
    dayOfWeek,
    peakDay,
    avgTimeBetweenGifts: avgTimeBetween !== null ? Math.round(avgTimeBetween * 10) / 10 : null,
    burstDetected,
    burstDescription,
    longestGapDays: Math.round(longestGapDays * 10) / 10,
    streakDays: maxStreak,
    giftFrequency,
    activeDaysPct: Math.round(activeDaysPct),
  };
}

// ─── Gift Analysis ───────────────────────────────────────────────────────────

function computePercentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

function computeGiftAnalysis(c: CampaignInput, donations: DonationInput[], donors: DonorInfo): GiftAnalysis {
  const amounts = donations.map((d) => num(d.amount)).filter((a) => a > 0);
  const sorted = [...amounts].sort((a, b) => a - b);
  const n = amounts.length;

  if (n === 0) {
    return {
      sweetSpot: 0, optimalAsk: 0, medianToMeanRatio: 0, standardDeviation: 0,
      coefficientOfVariation: 0, upgradePool: 0, upgradeRevenuePotential: 0,
      percentile25: 0, percentile75: 0, iqr: 0, giftEfficiency: 0,
    };
  }

  const mean = amounts.reduce((s, a) => s + a, 0) / n;
  const median = computeMedian(amounts);
  const variance = amounts.reduce((s, a) => s + (a - mean) ** 2, 0) / n;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 0;

  const p25 = computePercentile(sorted, 25);
  const p75 = computePercentile(sorted, 75);
  const iqr = p75 - p25;

  // Sweet spot: the mode-adjacent cluster center (rounded to nice number)
  const sweetSpot = Math.round(median / 5) * 5 || median;
  // Optimal ask: slightly above median to nudge up
  const optimalAsk = Math.round((median * 1.2) / 5) * 5 || Math.round(median * 1.2);

  // Upgrade pool: donors giving below the 60th percentile who could be nudged up
  const p60 = computePercentile(sorted, 60);
  const byDonor = new Map<string, number[]>();
  for (const d of donations) {
    const list = byDonor.get(d.donorName) || [];
    list.push(num(d.amount));
    byDonor.set(d.donorName, list);
  }
  let upgradePool = 0;
  let upgradeRevenue = 0;
  for (const [, gifts] of byDonor) {
    const donorAvg = gifts.reduce((s, a) => s + a, 0) / gifts.length;
    if (donorAvg < p60 && donorAvg > 0) {
      upgradePool++;
      upgradeRevenue += (p60 - donorAvg) * gifts.length;
    }
  }

  // Gift efficiency: how close avg gift is to covering goal per donor needed
  const goalPerDonor = num(c.goalAmount) > 0 && donors.unique > 0
    ? num(c.goalAmount) / Math.max(donors.unique * 2, 10)
    : 0;
  const giftEfficiency = goalPerDonor > 0 ? Math.min(100, (mean / goalPerDonor) * 100) : 0;

  return {
    sweetSpot: Math.round(sweetSpot),
    optimalAsk: Math.round(optimalAsk),
    medianToMeanRatio: mean > 0 ? median / mean : 0,
    standardDeviation: Math.round(stdDev),
    coefficientOfVariation: Math.round(cv * 100) / 100,
    upgradePool,
    upgradeRevenuePotential: Math.round(upgradeRevenue),
    percentile25: Math.round(p25),
    percentile75: Math.round(p75),
    iqr: Math.round(iqr),
    giftEfficiency: Math.round(giftEfficiency),
  };
}

// ─── Donor Lifecycle ─────────────────────────────────────────────────────────

function computeDonorLifecycle(donations: DonationInput[]): DonorLifecycle {
  const mkSegment = (label: string): DonorSegment => ({
    label, count: 0, revenue: 0, avgGift: 0, pctOfDonors: 0, pctOfRevenue: 0,
  });

  const result: DonorLifecycle = {
    champions: mkSegment('Champions'),
    regulars: mkSegment('Regular Givers'),
    newDonors: mkSegment('New Donors'),
    atRisk: mkSegment('At Risk'),
    oneTimers: mkSegment('One-Time Givers'),
  };

  if (donations.length === 0) return result;

  const byDonor = new Map<string, { gifts: number[]; dates: Date[]; total: number }>();
  for (const d of donations) {
    const entry = byDonor.get(d.donorName) || { gifts: [], dates: [], total: 0 };
    entry.gifts.push(num(d.amount));
    entry.dates.push(new Date(d.date));
    entry.total += num(d.amount);
    byDonor.set(d.donorName, entry);
  }

  const totalDonors = byDonor.size;
  const totalRevenue = donations.reduce((s, d) => s + num(d.amount), 0);

  // Sort all donor totals to find the median gift-per-donor
  const donorTotals = [...byDonor.values()].map((d) => d.total).sort((a, b) => b - a);
  const medianDonorTotal = donorTotals.length > 0 ? computeMedian(donorTotals) : 0;

  for (const [, data] of byDonor) {
    const giftCount = data.gifts.length;
    const lastGift = data.dates.reduce((latest, d) => (d > latest ? d : latest), new Date(0));
    const daysSinceLastGift = Math.max(0, Math.ceil((Date.now() - lastGift.getTime()) / DAY_MS));
    const firstGift = data.dates.reduce((earliest, d) => (d < earliest ? d : earliest), new Date());
    const isNew = daysSince(firstGift.toISOString()) <= 14;

    let segment: DonorSegment;

    if (giftCount >= 3 && data.total > medianDonorTotal * 1.5) {
      segment = result.champions;
    } else if (giftCount >= 2 && daysSinceLastGift <= 14) {
      segment = result.regulars;
    } else if (isNew && giftCount === 1) {
      segment = result.newDonors;
    } else if (giftCount >= 2 && daysSinceLastGift > 14) {
      segment = result.atRisk;
    } else {
      segment = result.oneTimers;
    }

    segment.count++;
    segment.revenue += data.total;
  }

  // Compute derived fields
  for (const seg of [result.champions, result.regulars, result.newDonors, result.atRisk, result.oneTimers]) {
    seg.avgGift = seg.count > 0 ? seg.revenue / seg.count : 0;
    seg.pctOfDonors = totalDonors > 0 ? (seg.count / totalDonors) * 100 : 0;
    seg.pctOfRevenue = totalRevenue > 0 ? (seg.revenue / totalRevenue) * 100 : 0;
  }

  return result;
}

// ─── Benchmarks ──────────────────────────────────────────────────────────────

function computeBenchmarks(
  c: CampaignInput,
  donors: DonorInfo,
  pace: PaceInfo,
  timeline: TimelineInfo
): Benchmark[] {
  const benchmarks: Benchmark[] = [];

  // Industry benchmarks for nonprofit fundraising campaigns
  // Sources: M+R Benchmarks, Blackbaud, AFP Fundraising Effectiveness Project
  const INDUSTRY = {
    avgGift: 128,
    medianGift: 50,
    repeatRate: 45,
    donationsPerDay: 0.8,
    goalCompletionRate: 65,
    avgDonorsPerCampaign: 25,
    concentrationThreshold: 40,
  };

  if (donors.avgGift > 0) {
    const delta = ((donors.avgGift - INDUSTRY.avgGift) / INDUSTRY.avgGift) * 100;
    benchmarks.push({
      metric: 'Average Gift',
      yours: `$${Math.round(donors.avgGift)}`,
      industry: `$${INDUSTRY.avgGift}`,
      delta: Math.round(delta),
      verdict: delta > 10 ? 'above' : delta < -10 ? 'below' : 'at',
      insight: delta > 20
        ? 'Your donors are giving significantly above average — strong cultivation.'
        : delta > 0
          ? 'Gift sizes are competitive with industry norms.'
          : delta > -20
            ? 'Slightly below average — consider suggesting specific gift amounts.'
            : 'Below industry average — gift optimization could lift this significantly.',
    });
  }

  if (donors.unique > 0) {
    const delta = ((donors.repeatPct - INDUSTRY.repeatRate) / INDUSTRY.repeatRate) * 100;
    benchmarks.push({
      metric: 'Repeat Donor Rate',
      yours: `${donors.repeatPct.toFixed(0)}%`,
      industry: `${INDUSTRY.repeatRate}%`,
      delta: Math.round(delta),
      verdict: delta > 10 ? 'above' : delta < -10 ? 'below' : 'at',
      insight: donors.repeatPct >= INDUSTRY.repeatRate
        ? 'Retention is strong — your donors are coming back.'
        : donors.repeatPct > 0
          ? 'Room to grow — follow-up sequences can boost repeat rates.'
          : 'No repeat donors yet — this is normal early on, but prioritize re-engagement.',
    });
  }

  if (pace.donationsPerDay > 0 && c.status === 'active') {
    const delta = ((pace.donationsPerDay - INDUSTRY.donationsPerDay) / INDUSTRY.donationsPerDay) * 100;
    benchmarks.push({
      metric: 'Donations/Day',
      yours: pace.donationsPerDay.toFixed(1),
      industry: INDUSTRY.donationsPerDay.toFixed(1),
      delta: Math.round(delta),
      verdict: delta > 10 ? 'above' : delta < -10 ? 'below' : 'at',
      insight: delta > 0
        ? 'Donation frequency exceeds typical campaigns — outreach is working.'
        : 'Below typical frequency — consider broadening distribution channels.',
    });
  }

  if (num(c.goalAmount) > 0 && (c.status === 'active' || c.status === 'completed')) {
    const pct = (num(c.raisedAmount) / num(c.goalAmount)) * 100;
    const timeAdj = timeline.timePct !== null && timeline.timePct > 0
      ? pct / timeline.timePct * 100
      : pct;
    const delta = timeAdj - INDUSTRY.goalCompletionRate;
    benchmarks.push({
      metric: 'Goal Progress (time-adj.)',
      yours: `${Math.round(timeAdj)}%`,
      industry: `${INDUSTRY.goalCompletionRate}%`,
      delta: Math.round(delta),
      verdict: delta > 10 ? 'above' : delta < -10 ? 'below' : 'at',
      insight: delta > 0
        ? 'You\'re outpacing typical campaigns at this stage.'
        : delta > -20
          ? 'Performance is within the normal range — stay the course.'
          : 'Significantly behind typical campaigns — consider strategic adjustments.',
    });
  }

  if (donors.unique >= 3 && donors.topConcentrationPct > 0) {
    const delta = INDUSTRY.concentrationThreshold - donors.topConcentrationPct;
    benchmarks.push({
      metric: 'Donor Concentration',
      yours: `${donors.topConcentrationPct.toFixed(0)}%`,
      industry: `<${INDUSTRY.concentrationThreshold}%`,
      delta: Math.round(delta),
      verdict: donors.topConcentrationPct < INDUSTRY.concentrationThreshold ? 'above' : donors.topConcentrationPct < 60 ? 'at' : 'below',
      insight: donors.topConcentrationPct < INDUSTRY.concentrationThreshold
        ? 'Revenue is well-distributed across donors — low single-donor risk.'
        : donors.topConcentrationPct < 60
          ? 'Moderate concentration — manageable but worth monitoring.'
          : 'High concentration risk — campaign success depends on a few key donors.',
    });
  }

  return benchmarks;
}

// ─── Sentiment ────────────────────────────────────────────────────────────────

function computeSentiment(c: CampaignInput, pace: PaceInfo, momentum: MomentumInfo): Sentiment {
  if (c.status === 'completed') {
    const completedPct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;
    if (completedPct >= 100) return 'strong';
    if (completedPct >= 75) return 'steady';
    if (completedPct >= 40) return 'concerning';
    return 'critical';
  }
  if (c.status === 'draft') return 'steady';

  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;

  if (pct >= 100) return 'strong';
  if (momentum.score >= 70 && pace.onTrack) return 'strong';
  if (momentum.score >= 50) return 'steady';
  if (momentum.score >= 30) return 'concerning';
  return 'critical';
}

// ─── Main Entry ───────────────────────────────────────────────────────────────

// ─── Portfolio Narrator ──────────────────────────────────────────────────────

export interface PortfolioNarration {
  headline: string;
  subtitle: string;
}

export function narrateCampaignPortfolio(campaigns: CampaignInput[]): PortfolioNarration {
  const total = campaigns.length;
  if (total === 0) {
    return {
      headline: 'No campaigns yet',
      subtitle: 'Create your first campaign to start fundraising',
    };
  }

  const active = campaigns.filter((c) => c.status === 'active');
  const completed = campaigns.filter((c) => c.status === 'completed');
  const drafts = campaigns.filter((c) => c.status === 'draft');
  const paused = campaigns.filter((c) => c.status === 'paused');

  const totalRaised = campaigns.reduce((s, c) => s + num(c.raisedAmount), 0);
  const totalGoal = campaigns.reduce((s, c) => s + num(c.goalAmount), 0);
  const totalDonors = campaigns.reduce((s, c) => s + num(c.donorCount), 0);
  const avgProgress = totalGoal > 0 ? Math.round((totalRaised / totalGoal) * 100) : 0;
  const avgGift = totalDonors > 0 ? totalRaised / totalDonors : 0;

  const seed = seedHash(`portfolio-${total}-${active.length}`);
  const raised = pick(seed, V.raised);
  const donors = pick(seed, V.donors, 1);

  const fmtCurrency = (n: number) => {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
    if (n >= 1_000) return `$${(n / 1_000).toFixed(1)}k`;
    return `$${Math.round(n)}`;
  };

  // Build headline
  let headline: string;
  if (active.length > 0 && totalRaised > 0) {
    headline = `${active.length} active campaign${active.length > 1 ? 's' : ''} ${active.length > 1 ? 'have' : 'has'} ${raised} ${fmtCurrency(totalRaised)} from ${totalDonors.toLocaleString()} ${donors}`;
  } else if (totalRaised > 0) {
    headline = `${fmtCurrency(totalRaised)} ${raised} across ${total} campaign${total > 1 ? 's' : ''} from ${totalDonors.toLocaleString()} ${donors}`;
  } else if (drafts.length > 0) {
    headline = `${drafts.length} campaign${drafts.length > 1 ? 's' : ''} in draft — ready to launch when you are`;
  } else {
    headline = `${total} campaign${total > 1 ? 's' : ''} in your portfolio`;
  }

  // Build subtitle
  const parts: string[] = [];

  if (avgProgress > 0 && avgProgress < 100) {
    parts.push(`tracking at ${avgProgress}% average progress`);
  } else if (avgProgress >= 100) {
    parts.push(`${pick(seed, V.exceeded)} goals on average`);
  }

  if (avgGift > 0) {
    parts.push(`${fmtCurrency(avgGift)} average gift`);
  }

  if (completed.length > 0) {
    parts.push(`${completed.length} ${pick(seed, V.closed)}`);
  }

  if (paused.length > 0) {
    parts.push(`${paused.length} paused`);
  }

  const subtitle = parts.length > 0
    ? parts.slice(0, 2).join(' · ')
    : `${total} campaign${total > 1 ? 's' : ''} total`;

  return { headline, subtitle };
}

export function analyzeCampaign(
  campaign: CampaignInput,
  donations: DonationInput[]
): CampaignAnalysis {
  // Normalize all numeric inputs
  const c = {
    ...campaign,
    goalAmount: num(campaign.goalAmount),
    raisedAmount: num(campaign.raisedAmount),
    donorCount: num(campaign.donorCount),
  };
  const d = donations.map((dn) => ({ ...dn, amount: num(dn.amount) }));

  const seed = seedHash(c.name + c.status);
  const pct = c.goalAmount > 0 ? Math.min((c.raisedAmount / c.goalAmount) * 100, 999) : 0;
  const remaining = Math.max(0, c.goalAmount - c.raisedAmount);

  const timeline = computeTimeline(c);
  const pace = computePace(c, d, timeline);
  const donors = computeDonors(c, d);
  const momentum = computeMomentum(c, pace, donors, timeline);
  const sentiment = computeSentiment(c, pace, momentum);
  const risks = detectRisks(c, pace, donors, timeline);
  const opportunities = detectOpportunities(c, pace, donors, timeline);
  const scenarios = projectScenarios(c, pace, timeline);
  const healthScore = computeHealthScore(c, pace, donors, timeline, momentum);
  const givingPatterns = computeGivingPatterns(d, timeline);
  const giftAnalysis = computeGiftAnalysis(c, d, donors);
  const donorLifecycle = computeDonorLifecycle(d);
  const benchmarks = computeBenchmarks(c, donors, pace, timeline);

  return {
    sentiment,
    seed,
    pct,
    remaining,
    timeline,
    pace,
    donors,
    momentum,
    risks,
    opportunities,
    scenarios,
    healthScore,
    givingPatterns,
    giftAnalysis,
    donorLifecycle,
    benchmarks,
  };
}
