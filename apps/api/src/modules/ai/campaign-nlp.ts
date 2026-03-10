/**
 * Campaign NLP Engine (Backend)
 *
 * Deterministic template-based analysis producing rich natural language
 * insights from campaign + donation data. No AI API calls — pure computation.
 *
 * Ported from apps/web/src/lib/campaign-nlp.ts for use in Stream agent tools.
 */

const DAY_MS = 86_400_000;

// ─── Types ───────────────────────────────────────────────────────────────────

export interface CampaignInput {
  name: string;
  status: string;
  goalAmount: number;
  raisedAmount: number;
  donorCount: number;
  startDate?: string | null;
  endDate?: string | null;
  type?: string | null;
}

export interface DonationInput {
  id: string;
  amount: number;
  donorName: string;
  date: string;
}

export type Sentiment = 'strong' | 'steady' | 'concerning' | 'critical';
type Trend = 'rising' | 'stable' | 'falling';

interface TimelineInfo {
  daysActive: number;
  daysRemaining: number | null;
  totalDuration: number | null;
  timePct: number | null;
  isOverdue: boolean;
}

interface PaceInfo {
  dailyVelocity: number;
  weeklyVelocity: number;
  requiredDaily: number | null;
  projectedTotal: number | null;
  onTrack: boolean;
  thisWeekAmount: number;
  thisWeekCount: number;
  lastWeekAmount: number;
  lastWeekCount: number;
  velocityChangePct: number;
  trend: Trend;
  isFirstWeek: boolean;
}

interface DonorInfo {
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
}

interface RiskSignal {
  severity: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

interface Opportunity {
  impact: 'high' | 'medium' | 'low';
  title: string;
  detail: string;
}

interface Scenario {
  label: string;
  description: string;
  projected: number;
  vsGoalPct: number;
}

export interface TopDonor {
  name: string;
  totalGiven: number;
  giftCount: number;
}

export interface CampaignAnalysis {
  sentiment: Sentiment;
  pct: number;
  remaining: number;
  timeline: TimelineInfo;
  pace: PaceInfo;
  donors: DonorInfo;
  topDonors: TopDonor[];
  risks: RiskSignal[];
  opportunities: Opportunity[];
  scenarios: Scenario[];
  summary: string;
  suggestions: string[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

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

function fmt(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

// ─── Compute Functions ───────────────────────────────────────────────────────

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

function computePace(c: CampaignInput, donations: DonationInput[], t: TimelineInfo): PaceInfo {
  const raised = num(c.raisedAmount);
  const goal = num(c.goalAmount);
  const dailyVelocity = t.daysActive > 0 ? raised / t.daysActive : 0;
  const weeklyVelocity = dailyVelocity * 7;
  const remaining = Math.max(0, goal - raised);
  const requiredDaily =
    t.daysRemaining !== null && t.daysRemaining > 0 ? remaining / t.daysRemaining : null;
  const projectedTotal = t.daysRemaining !== null ? raised + dailyVelocity * t.daysRemaining : null;
  const onTrack =
    requiredDaily !== null
      ? dailyVelocity >= requiredDaily * 0.9
      : !(t.isOverdue && goal > 0 && raised < goal);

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
    : velocityChangePct > 10
      ? 'rising'
      : velocityChangePct < -10
        ? 'falling'
        : 'stable';

  return {
    dailyVelocity,
    weeklyVelocity,
    requiredDaily,
    projectedTotal,
    onTrack,
    thisWeekAmount,
    thisWeekCount,
    lastWeekAmount,
    lastWeekCount,
    velocityChangePct,
    trend,
    isFirstWeek,
  };
}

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
  };
  if (!donations.length) return empty;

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

  const raised = num(c.raisedAmount) || sum;
  let topConcentrationPct = 0;
  if (unique >= 5) {
    const donorTotals = [...byDonor.entries()]
      .map(([, ds]) => ds.reduce((s, d) => s + d.amount, 0))
      .sort((a, b) => b - a);
    const top10Count = Math.max(1, Math.ceil(donorTotals.length * 0.1));
    const top10Total = donorTotals.slice(0, top10Count).reduce((s, v) => s + v, 0);
    topConcentrationPct = raised > 0 ? (top10Total / raised) * 100 : 0;
  } else if (unique >= 2) {
    const largestTotal = byDonor.get(largest.donor)?.reduce((s, d) => s + d.amount, 0) ?? 0;
    topConcentrationPct = raised > 0 ? (largestTotal / raised) * 100 : 0;
  } else if (unique === 1) {
    topConcentrationPct = 100;
  }

  const newThisWeek = [...byDonor.entries()].filter(([, ds]) => {
    const earliest = ds.reduce((min, d) => {
      const dt = new Date(d.date);
      return dt < min ? dt : min;
    }, new Date());
    return daysSince(earliest.toISOString()) <= 7;
  }).length;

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
  };
}

function computeTopDonors(donations: DonationInput[]): TopDonor[] {
  if (!donations.length) return [];
  const byDonor = new Map<string, { total: number; count: number }>();
  for (const d of donations) {
    const existing = byDonor.get(d.donorName) ?? { total: 0, count: 0 };
    existing.total += num(d.amount);
    existing.count++;
    byDonor.set(d.donorName, existing);
  }
  return [...byDonor.entries()]
    .map(([name, { total, count }]) => ({ name, totalGiven: total, giftCount: count }))
    .sort((a, b) => b.totalGiven - a.totalGiven)
    .slice(0, 10);
}

function detectRisks(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo
): RiskSignal[] {
  const risks: RiskSignal[] = [];
  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;

  if (c.status === 'draft') {
    if (num(c.goalAmount) === 0)
      risks.push({
        severity: 'high',
        title: 'No goal amount set',
        detail: 'Set a specific, achievable fundraising target.',
      });
    if (!c.endDate)
      risks.push({
        severity: 'medium',
        title: 'No deadline',
        detail: 'Setting a deadline drives donor action and enables pace tracking.',
      });
    return risks;
  }

  if (donors.unique >= 5 && donors.topConcentrationPct > 60)
    risks.push({
      severity: 'high',
      title: 'High donor concentration',
      detail: `Top 10% of donors account for ${donors.topConcentrationPct.toFixed(0)}% of funds. If any major donor disengages, revenue could drop significantly.`,
    });

  if (pace.trend === 'falling' && pace.velocityChangePct < -25)
    risks.push({
      severity: 'high',
      title: 'Sharp velocity decline',
      detail: `Donation volume dropped ${Math.abs(pace.velocityChangePct).toFixed(0)}% this week versus last.`,
    });

  if (timeline.isOverdue && c.status === 'active')
    risks.push({
      severity: 'high',
      title: 'Past deadline',
      detail: 'Campaign end date has passed but the campaign is still active.',
    });
  else if (timeline.daysRemaining !== null && timeline.daysRemaining <= 7 && pct < 80)
    risks.push({
      severity: 'high',
      title: 'Final week with significant gap',
      detail: `Only ${timeline.daysRemaining} days remain at ${pct.toFixed(0)}% of goal.`,
    });

  if (pace.thisWeekCount === 0 && c.status === 'active' && donors.unique > 0)
    risks.push({
      severity: 'medium',
      title: 'No recent activity',
      detail: 'No donations in the past 7 days. Consider a reminder email or social push.',
    });

  if (donors.unique === 0 && c.status === 'active')
    risks.push({
      severity: 'medium',
      title: 'No donors yet',
      detail: "Campaign is live but hasn't received any donations.",
    });

  return risks;
}

function detectOpportunities(
  c: CampaignInput,
  pace: PaceInfo,
  donors: DonorInfo,
  timeline: TimelineInfo
): Opportunity[] {
  const opps: Opportunity[] = [];
  const pct = num(c.goalAmount) > 0 ? (num(c.raisedAmount) / num(c.goalAmount)) * 100 : 0;
  const remaining = Math.max(0, num(c.goalAmount) - num(c.raisedAmount));

  if (c.status === 'draft') {
    opps.push({
      impact: 'high',
      title: 'Prepare launch communications',
      detail: 'Draft launch email and social posts before going live.',
    });
    if (!c.endDate)
      opps.push({
        impact: 'high',
        title: 'Set a campaign deadline',
        detail: 'Campaigns with deadlines create urgency.',
      });
    return opps;
  }

  if (c.status === 'completed') {
    opps.push({
      impact: 'high',
      title: 'Send impact report',
      detail: `Your ${donors.unique} donors should receive an impact report showing how their donations will be used.`,
    });
    if (donors.repeatPct < 30 && donors.unique >= 3)
      opps.push({
        impact: 'high',
        title: 'Convert to recurring donors',
        detail: `Only ${donors.repeatPct.toFixed(0)}% of donors gave more than once.`,
      });
    return opps;
  }

  const milestones = [25, 50, 75, 90];
  for (const m of milestones) {
    if (pct >= m && pct < m + 10) {
      opps.push({
        impact: 'high',
        title: `${m}% milestone — communicate it`,
        detail: `You've crossed ${m}%. Sharing progress creates social proof and urgency.`,
      });
      break;
    }
  }

  if (pct >= 100)
    opps.push({
      impact: 'high',
      title: 'Goal exceeded — set a stretch target',
      detail: 'Capitalize on momentum by announcing a stretch goal.',
    });

  if (remaining > 0 && remaining <= donors.largest.amount * 5 && pct >= 65 && donors.unique >= 3)
    opps.push({
      impact: 'high',
      title: 'Close to goal — targeted major ask',
      detail: `Only ${fmt(remaining)} remaining. Largest gift so far: ${fmt(donors.largest.amount)}.`,
    });

  if (donors.repeatPct < 15 && donors.unique >= 5)
    opps.push({
      impact: 'high',
      title: 'Untapped repeat giving potential',
      detail: `Only ${donors.repeatPct.toFixed(0)}% of donors gave more than once.`,
    });

  if (pace.trend === 'rising' && pace.velocityChangePct > 15)
    opps.push({
      impact: 'medium',
      title: 'Capitalize on rising momentum',
      detail: `Velocity up ${pace.velocityChangePct.toFixed(0)}% this week — amplify now.`,
    });

  return opps;
}

function projectScenarios(c: CampaignInput, pace: PaceInfo, timeline: TimelineInfo): Scenario[] {
  const scenarios: Scenario[] = [];
  const goal = num(c.goalAmount);
  if (goal <= 0 || pace.dailyVelocity <= 0) return scenarios;
  const raised = num(c.raisedAmount);

  if (timeline.daysRemaining !== null && timeline.daysRemaining > 0) {
    const current = raised + pace.dailyVelocity * timeline.daysRemaining;
    scenarios.push({
      label: 'Current trajectory',
      description: `Maintain ${fmt(pace.dailyVelocity)}/day for ${timeline.daysRemaining} days`,
      projected: Math.round(current),
      vsGoalPct: (current / goal) * 100,
    });
    const boosted = raised + pace.dailyVelocity * 1.3 * timeline.daysRemaining;
    scenarios.push({
      label: 'With outreach push (+30%)',
      description: 'Email + social drives 30% velocity increase',
      projected: Math.round(boosted),
      vsGoalPct: (boosted / goal) * 100,
    });
  } else {
    const remaining = Math.max(0, goal - raised);
    const daysToGoal = pace.dailyVelocity > 0 ? Math.ceil(remaining / pace.dailyVelocity) : null;
    if (daysToGoal !== null)
      scenarios.push({
        label: 'At current pace',
        description: `Reach goal in ~${daysToGoal} days at ${fmt(pace.dailyVelocity)}/day`,
        projected: goal,
        vsGoalPct: 100,
      });
    const in30 = raised + pace.dailyVelocity * 30;
    scenarios.push({
      label: '30-day projection',
      description: "Where you'll be in 30 days at current pace",
      projected: Math.round(in30),
      vsGoalPct: (in30 / goal) * 100,
    });
  }

  return scenarios;
}

// ─── Summary Text Generator ──────────────────────────────────────────────────

function buildSummaryText(
  c: CampaignInput,
  analysis: Omit<CampaignAnalysis, 'summary' | 'suggestions'>
): string {
  const { pct, timeline, pace, donors, risks, opportunities, scenarios } = analysis;
  const lines: string[] = [];
  const name = c.name;
  const raised = num(c.raisedAmount);
  const goal = num(c.goalAmount);

  // Header
  const sentimentLabels: Record<Sentiment, string> = {
    strong: 'performing strongly',
    steady: 'on a steady track',
    concerning: 'showing some concerns',
    critical: 'at risk',
  };
  lines.push(
    `**"${name}"** is ${sentimentLabels[analysis.sentiment]} — ${pct.toFixed(1)}% of its ${fmt(goal)} goal reached (${fmt(raised)} raised).`
  );

  // Timeline
  if (c.status === 'draft') {
    lines.push(
      `\n**Status:** Draft${timeline.totalDuration ? ` — ${timeline.totalDuration}-day campaign window planned` : ''}.`
    );
  } else if (c.status === 'completed') {
    lines.push(`\n**Status:** Completed after ${timeline.daysActive} days.`);
  } else {
    const timeStr =
      timeline.daysRemaining !== null
        ? `${timeline.daysActive} days active, ${timeline.daysRemaining} remaining`
        : `${timeline.daysActive} days active (no end date)`;
    lines.push(`\n**Timeline:** ${timeStr}.`);
  }

  // Pace (active only)
  if (c.status === 'active') {
    lines.push(`**Pace:** ${fmt(pace.dailyVelocity)}/day (${fmt(pace.weeklyVelocity)}/week).`);
    if (pace.requiredDaily !== null)
      lines.push(
        `Required pace: ${fmt(pace.requiredDaily)}/day — ${pace.onTrack ? 'on track' : 'behind pace'}.`
      );
    if (!pace.isFirstWeek) {
      const trendLabel =
        pace.trend === 'rising'
          ? `up ${pace.velocityChangePct.toFixed(0)}%`
          : pace.trend === 'falling'
            ? `down ${Math.abs(pace.velocityChangePct).toFixed(0)}%`
            : 'holding steady';
      lines.push(
        `Week-over-week: ${trendLabel}. This week: ${pace.thisWeekCount} donations (${fmt(pace.thisWeekAmount)}).`
      );
    }
  }

  // Donors
  if (donors.unique > 0) {
    lines.push(
      `\n**Donors:** ${donors.unique} unique, ${donors.totalGifts} total gifts. Avg gift: ${fmt(donors.avgGift)}, median: ${fmt(donors.medianGift)}.`
    );
    lines.push(
      `Largest: ${fmt(donors.largest.amount)} (${donors.largest.donor}). Repeat rate: ${donors.repeatPct.toFixed(0)}%.`
    );
    if (donors.unique >= 5)
      lines.push(
        `Concentration: top 10% contribute ${donors.topConcentrationPct.toFixed(0)}% of total.`
      );
  } else {
    lines.push(`\n**Donors:** No donations received yet.`);
  }

  // Risks
  if (risks.length > 0) {
    lines.push(`\n**Risks:**`);
    for (const r of risks) lines.push(`- ⚠️ **${r.title}** (${r.severity}): ${r.detail}`);
  }

  // Opportunities
  if (opportunities.length > 0) {
    lines.push(`\n**Opportunities:**`);
    for (const o of opportunities.slice(0, 3)) lines.push(`- 💡 **${o.title}**: ${o.detail}`);
  }

  // Scenarios
  if (scenarios.length > 0) {
    lines.push(`\n**Projections:**`);
    for (const s of scenarios)
      lines.push(
        `- ${s.label}: ${fmt(s.projected)} (${s.vsGoalPct.toFixed(0)}% of goal) — ${s.description}`
      );
  }

  return lines.join('\n');
}

function buildSuggestions(
  c: CampaignInput,
  analysis: Omit<CampaignAnalysis, 'summary' | 'suggestions'>
): string[] {
  const suggestions: string[] = [];
  if (c.status === 'active') {
    if (analysis.donors.unique > 0) suggestions.push(`View top donors for ${c.name}`);
    if (analysis.pace.thisWeekCount === 0) suggestions.push('Draft a reminder email to donors');
    if (analysis.pct >= 25) suggestions.push('Draft a milestone update');
    suggestions.push('Compare with other campaigns');
  } else if (c.status === 'completed') {
    suggestions.push('Send impact report to donors');
    suggestions.push('Launch a follow-up campaign');
  } else if (c.status === 'draft') {
    suggestions.push('Draft launch email');
    suggestions.push('Set campaign deadline');
  }
  return suggestions.slice(0, 3);
}

// ─── Main Entry ──────────────────────────────────────────────────────────────

export function analyzeCampaign(
  campaign: CampaignInput,
  donations: DonationInput[]
): CampaignAnalysis {
  const c = {
    ...campaign,
    goalAmount: num(campaign.goalAmount),
    raisedAmount: num(campaign.raisedAmount),
    donorCount: num(campaign.donorCount),
  };
  const d = donations.map((dn) => ({ ...dn, amount: num(dn.amount) }));

  const pct = c.goalAmount > 0 ? Math.min((c.raisedAmount / c.goalAmount) * 100, 999) : 0;
  const remaining = Math.max(0, c.goalAmount - c.raisedAmount);

  const timeline = computeTimeline(c);
  const pace = computePace(c, d, timeline);
  const donors = computeDonors(c, d);
  const topDonors = computeTopDonors(d);
  const risks = detectRisks(c, pace, donors, timeline);
  const opportunities = detectOpportunities(c, pace, donors, timeline);
  const scenarios = projectScenarios(c, pace, timeline);

  // Sentiment
  let sentiment: Sentiment;
  if (c.status === 'completed') {
    sentiment =
      pct >= 100 ? 'strong' : pct >= 75 ? 'steady' : pct >= 40 ? 'concerning' : 'critical';
  } else if (c.status === 'draft') {
    sentiment = 'steady';
  } else if (pct >= 100) {
    sentiment = 'strong';
  } else {
    const highRisks = risks.filter((r) => r.severity === 'high').length;
    sentiment =
      highRisks >= 2
        ? 'critical'
        : highRisks === 1
          ? 'concerning'
          : pace.onTrack
            ? 'steady'
            : 'concerning';
    if (pace.trend === 'rising' && pace.onTrack && pct >= 30) sentiment = 'strong';
  }

  const partial = {
    sentiment,
    pct,
    remaining,
    timeline,
    pace,
    donors,
    topDonors,
    risks,
    opportunities,
    scenarios,
  };
  const summary = buildSummaryText(c, partial);
  const suggestions = buildSuggestions(c, partial);

  return { ...partial, summary, suggestions };
}
