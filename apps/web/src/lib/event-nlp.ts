/**
 * Event NLP Engine — frontend port.
 * Pure deterministic analytics, zero API calls.
 */

import { useMemo } from 'react';

const DAY_MS = 86_400_000;

// ─── Vocabulary (natural-language variation) ────────────────────────────────

export const V = {
  attendees: ['attendees', 'registrants', 'guests', 'participants'],
  registered: ['registered', 'signed up', 'enrolled', 'booked'],
  filled: ['filled', 'at capacity', 'booked up', 'sold out'],
  strong: ['strong', 'impressive', 'solid', 'robust'],
  healthy: ['healthy', 'solid', 'good', 'positive'],
  pace: ['pace', 'velocity', 'rate', 'momentum'],
  suggest: ['suggesting', 'indicating', 'pointing to', 'signaling'],
  insight: ['Key insight', 'Notable finding', 'Worth noting', 'Important'],
  opportunity: ['opportunity', 'potential', 'opening', 'chance'],
  connector: ['Looking ahead', 'Projecting forward', 'Based on trends', 'Forecasting'],
  raised: ['generated', 'brought in', 'collected', 'earned'],
  pattern: ['pattern', 'behavior', 'trend', 'dynamic'],
  concentrated: ['highly concentrated — a single-point-of-failure risk', 'concentrated to a degree that warrants attention'],
  broad: ['well-distributed', 'broadly spread'],
} as const;

export function pick(seed: number, options: readonly string[]): string {
  return options[seed % options.length];
}

// ─── Input Types ────────────────────────────────────────────────────────────

export interface EventInput {
  name: string;
  status: 'draft' | 'published' | 'cancelled' | 'completed';
  type: 'gala' | 'auction' | 'walk_run' | 'virtual' | 'conference' | 'other';
  capacity: number | null;
  startDate: string | null;
  endDate: string | null;
  createdAt: string;
  ticketRevenue: number;
  ticketsSold: number;
  totalTicketCapacity: number;
  description?: string;
}

export interface AttendeeInput {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  status: 'registered' | 'checked_in' | 'cancelled' | 'no_show';
  registrationDate: string;
  checkInDate: string | null;
  ticketPrice: number;
  contactId: string | null;
}

export interface InvitationInput {
  id: string;
  email: string;
  status: 'pending' | 'sent' | 'delivered' | 'opened' | 'accepted' | 'declined' | 'maybe' | 'expired';
  sentAt: string | null;
  respondedAt: string | null;
}

export interface TicketTierInput {
  name: string;
  price: number;
  capacity: number | null;
  soldCount: number;
  isActive: boolean;
}

// ─── Output Types ───────────────────────────────────────────────────────────

export type Sentiment = 'strong' | 'steady' | 'concerning' | 'critical';
export type Trend = 'rising' | 'stable' | 'falling';

export interface TimelineInfo {
  daysUntilEvent: number;
  daysSinceCreated: number;
  totalPrepDays: number;
  timePct: number;
  isOverdue: boolean;
  isPast: boolean;
}

export interface RegistrationPace {
  dailyVelocity: number;
  weeklyVelocity: number;
  projectedAttendance: number;
  fillRate: number;
  trend: Trend;
  thisWeekCount: number;
  lastWeekCount: number;
  velocityChangePct: number;
  isFirstWeek: boolean;
  registrationsPerDay: number;
}

export interface FunnelMetrics {
  invitationsSent: number;
  opened: number;
  accepted: number;
  declined: number;
  maybe: number;
  pending: number;
  expired: number;
  openRate: number;
  acceptRate: number;
  declineRate: number;
  responseRate: number;
}

export interface AttendeeMetrics {
  total: number;
  checkedIn: number;
  cancelled: number;
  noShow: number;
  checkInRate: number;
  cancellationRate: number;
  noShowRate: number;
  avgTicketPrice: number;
  revenuePerAttendee: number;
  uniqueContacts: number;
  returningDonors: number;
}

export interface RevenueMetrics {
  totalRevenue: number;
  projectedRevenue: number;
  avgTicketPrice: number;
  revenuePerDay: number;
  highestTicketPrice: number;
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
  projectedAttendance: number;
  projectedRevenue: number;
  tag: 'likely' | 'possible' | 'stretch';
}

export interface HealthScore {
  overall: number;
  components: {
    fillRate: number;
    outreach: number;
    engagement: number;
    logistics: number;
    momentum: number;
  };
}

export interface MomentumInfo {
  score: number;
  trend: Trend;
  label: string;
  factors: { label: string; impact: 'positive' | 'neutral' | 'negative'; value: string }[];
}

export interface RegistrationPattern {
  dayOfWeek: { day: string; shortDay: string; count: number; pctOfTotal: number }[];
  peakDay: string;
  avgTimeBetweenRegistrations: number | null;
  streakDays: number;
  activeDaysPct: number;
  burstDetected: boolean;
  burstDescription: string | null;
}

export interface TicketAnalysis {
  tiers: { name: string; price: number; sold: number; capacity: number | null; revenue: number; pctOfSales: number }[];
  avgPrice: number;
  medianPrice: number;
  sweetSpot: number;
  bestSeller: string | null;
  revenueConcentration: string;
}

export interface SparklinePoint {
  day: number;
  count: number;
  revenue: number;
}

export interface Benchmark {
  metric: string;
  yours: number | string;
  industry: number | string;
  delta: number;
  verdict: 'above' | 'at' | 'below';
  insight: string;
}

export interface EventAnalysis {
  seed: number;
  sentiment: Sentiment;
  fillRate: number;
  timeline: TimelineInfo;
  registration: RegistrationPace;
  funnel: FunnelMetrics;
  attendees: AttendeeMetrics;
  revenue: RevenueMetrics;
  risks: RiskSignal[];
  opportunities: Opportunity[];
  scenarios: Scenario[];
  healthScore: HealthScore;
  momentum: MomentumInfo;
  registrationPatterns: RegistrationPattern;
  ticketAnalysis: TicketAnalysis;
  benchmarks: Benchmark[];
  summary: string;
  suggestions: string[];
}

// ─── Computation ────────────────────────────────────────────────────────────

function computeTimeline(event: EventInput, now: Date): TimelineInfo {
  const created = new Date(event.createdAt);
  const daysSinceCreated = Math.max(1, Math.floor((now.getTime() - created.getTime()) / DAY_MS));

  if (!event.startDate) {
    return { daysUntilEvent: Infinity, daysSinceCreated, totalPrepDays: daysSinceCreated, timePct: 0, isOverdue: false, isPast: false };
  }

  const start = new Date(event.startDate);
  const end = event.endDate ? new Date(event.endDate) : start;
  const daysUntilEvent = Math.floor((start.getTime() - now.getTime()) / DAY_MS);
  const totalPrepDays = Math.max(1, Math.floor((start.getTime() - created.getTime()) / DAY_MS));
  const timePct = Math.min(100, Math.max(0, ((totalPrepDays - Math.max(0, daysUntilEvent)) / totalPrepDays) * 100));
  const isPast = end.getTime() < now.getTime();
  const isOverdue = isPast && event.status === 'published';

  return { daysUntilEvent, daysSinceCreated, totalPrepDays, timePct, isOverdue, isPast };
}

function computeRegistrationPace(event: EventInput, attendees: AttendeeInput[], now: Date): RegistrationPace {
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const total = active.length;
  const created = new Date(event.createdAt);
  const daysActive = Math.max(1, (now.getTime() - created.getTime()) / DAY_MS);
  const dailyVelocity = total / daysActive;
  const weeklyVelocity = dailyVelocity * 7;

  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const twoWeeksAgo = new Date(now.getTime() - 14 * DAY_MS);
  const thisWeekCount = active.filter((a) => new Date(a.registrationDate) >= weekAgo).length;
  const lastWeekCount = active.filter((a) => {
    const d = new Date(a.registrationDate);
    return d >= twoWeeksAgo && d < weekAgo;
  }).length;

  const isFirstWeek = daysActive <= 7;
  let velocityChangePct = 0;
  if (lastWeekCount > 0) velocityChangePct = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;

  let trend: Trend = 'stable';
  if (!isFirstWeek) {
    if (velocityChangePct > 15) trend = 'rising';
    else if (velocityChangePct < -15) trend = 'falling';
  }

  const capacity = event.capacity ?? 0;
  const fillRate = capacity > 0 ? (total / capacity) * 100 : 0;

  let projectedAttendance = total;
  if (event.startDate) {
    const daysLeft = Math.max(0, (new Date(event.startDate).getTime() - now.getTime()) / DAY_MS);
    projectedAttendance = Math.round(total + dailyVelocity * daysLeft);
  }

  return {
    dailyVelocity: Math.round(dailyVelocity * 100) / 100,
    weeklyVelocity: Math.round(weeklyVelocity * 100) / 100,
    projectedAttendance,
    fillRate: Math.round(fillRate * 10) / 10,
    trend,
    thisWeekCount,
    lastWeekCount,
    velocityChangePct: Math.round(velocityChangePct),
    isFirstWeek,
    registrationsPerDay: Math.round(dailyVelocity * 10) / 10,
  };
}

function computeFunnel(invitations: InvitationInput[]): FunnelMetrics {
  const sent = invitations.filter((i) => i.sentAt || ['sent', 'delivered', 'opened', 'accepted', 'declined', 'maybe'].includes(i.status));
  const opened = invitations.filter((i) => ['opened', 'accepted', 'declined', 'maybe'].includes(i.status));
  const accepted = invitations.filter((i) => i.status === 'accepted');
  const declined = invitations.filter((i) => i.status === 'declined');
  const maybe = invitations.filter((i) => i.status === 'maybe');
  const pending = invitations.filter((i) => ['pending', 'sent', 'delivered'].includes(i.status));
  const expired = invitations.filter((i) => i.status === 'expired');
  const total = sent.length || 1;
  const responded = accepted.length + declined.length + maybe.length;

  return {
    invitationsSent: sent.length,
    opened: opened.length,
    accepted: accepted.length,
    declined: declined.length,
    maybe: maybe.length,
    pending: pending.length,
    expired: expired.length,
    openRate: Math.round((opened.length / total) * 100),
    acceptRate: Math.round((accepted.length / total) * 100),
    declineRate: Math.round((declined.length / total) * 100),
    responseRate: Math.round((responded / total) * 100),
  };
}

function computeAttendeeMetrics(attendees: AttendeeInput[], event: EventInput): AttendeeMetrics {
  const total = attendees.filter((a) => a.status !== 'cancelled').length;
  const checkedIn = attendees.filter((a) => a.status === 'checked_in').length;
  const cancelled = attendees.filter((a) => a.status === 'cancelled').length;
  const noShow = attendees.filter((a) => a.status === 'no_show').length;
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const prices = active.map((a) => a.ticketPrice).filter((p) => p > 0);
  const avgTicketPrice = prices.length > 0 ? prices.reduce((s, p) => s + p, 0) / prices.length : 0;
  const revenuePerAttendee = total > 0 ? event.ticketRevenue / total : 0;
  const contactIds = new Set(active.map((a) => a.contactId).filter(Boolean));

  return {
    total, checkedIn, cancelled, noShow,
    checkInRate: total > 0 ? Math.round((checkedIn / total) * 100) : 0,
    cancellationRate: attendees.length > 0 ? Math.round((cancelled / attendees.length) * 100) : 0,
    noShowRate: total > 0 ? Math.round((noShow / total) * 100) : 0,
    avgTicketPrice: Math.round(avgTicketPrice * 100) / 100,
    revenuePerAttendee: Math.round(revenuePerAttendee * 100) / 100,
    uniqueContacts: contactIds.size,
    returningDonors: contactIds.size,
  };
}

function computeRevenue(event: EventInput, attendees: AttendeeInput[], timeline: TimelineInfo): RevenueMetrics {
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const prices = active.map((a) => a.ticketPrice).filter((p) => p > 0);
  const totalRevenue = event.ticketRevenue;
  const avgTicketPrice = prices.length > 0 ? prices.reduce((s, p) => s + p, 0) / prices.length : 0;
  const highestTicketPrice = prices.length > 0 ? Math.max(...prices) : 0;
  const days = Math.max(1, timeline.daysSinceCreated);
  const revenuePerDay = totalRevenue / days;
  let projectedRevenue = totalRevenue;
  if (timeline.daysUntilEvent > 0 && timeline.daysUntilEvent !== Infinity) {
    projectedRevenue = totalRevenue + revenuePerDay * timeline.daysUntilEvent;
  }

  return {
    totalRevenue: Math.round(totalRevenue * 100) / 100,
    projectedRevenue: Math.round(projectedRevenue * 100) / 100,
    avgTicketPrice: Math.round(avgTicketPrice * 100) / 100,
    revenuePerDay: Math.round(revenuePerDay * 100) / 100,
    highestTicketPrice,
  };
}

function computeHealthScore(
  event: EventInput,
  reg: RegistrationPace,
  funnel: FunnelMetrics,
  att: AttendeeMetrics,
  tl: TimelineInfo,
  mom: MomentumInfo,
): HealthScore {
  // Fill Rate (0-100): how well is the event filling up?
  let fillRateScore: number;
  if (event.status === 'draft') fillRateScore = 50;
  else if (event.status === 'completed') fillRateScore = att.total > 0 ? Math.min(100, reg.fillRate * 1.1) : 30;
  else fillRateScore = Math.min(100, reg.fillRate > 0 ? reg.fillRate * 1.1 : (att.total > 0 ? 40 : 10));

  // Outreach (0-100): invitation effectiveness
  let outreachScore: number;
  if (funnel.invitationsSent === 0) outreachScore = event.status === 'draft' ? 50 : 20;
  else {
    const openWeight = Math.min(40, funnel.openRate * 0.6);
    const acceptWeight = Math.min(40, funnel.acceptRate * 0.8);
    const responseWeight = Math.min(20, funnel.responseRate * 0.3);
    outreachScore = Math.round(openWeight + acceptWeight + responseWeight);
  }

  // Engagement (0-100): check-in rate, attendance quality
  let engagementScore: number;
  if (event.status === 'completed') {
    engagementScore = Math.min(100, att.checkInRate * 1.2);
  } else if (event.status === 'draft') {
    engagementScore = 50;
  } else {
    const hasAttendees = att.total > 0 ? 30 : 0;
    const lowCancellation = att.cancellationRate < 10 ? 30 : att.cancellationRate < 20 ? 15 : 0;
    const contactRate = att.uniqueContacts > 0 ? Math.min(40, (att.uniqueContacts / Math.max(1, att.total)) * 40) : 20;
    engagementScore = hasAttendees + lowCancellation + contactRate;
  }

  // Logistics (0-100): event readiness
  let logisticsScore = 0;
  if (event.startDate) logisticsScore += 25;
  if (event.capacity) logisticsScore += 25;
  if (event.description) logisticsScore += 15;
  if (event.endDate) logisticsScore += 10;
  if (event.status !== 'draft') logisticsScore += 15;
  logisticsScore = Math.min(100, logisticsScore + 10);

  // Momentum (0-100): registration trend
  const momentumScore = mom.score;

  const overall = Math.round(
    fillRateScore * 0.3 + outreachScore * 0.2 + engagementScore * 0.2 + logisticsScore * 0.1 + momentumScore * 0.2
  );

  return {
    overall: Math.min(100, Math.max(0, overall)),
    components: {
      fillRate: Math.round(Math.min(100, Math.max(0, fillRateScore))),
      outreach: Math.round(Math.min(100, Math.max(0, outreachScore))),
      engagement: Math.round(Math.min(100, Math.max(0, engagementScore))),
      logistics: Math.round(Math.min(100, Math.max(0, logisticsScore))),
      momentum: Math.round(Math.min(100, Math.max(0, momentumScore))),
    },
  };
}

function computeMomentum(event: EventInput, reg: RegistrationPace, funnel: FunnelMetrics, tl: TimelineInfo): MomentumInfo {
  const factors: MomentumInfo['factors'] = [];
  let score = 50; // baseline

  // Registration trend
  if (reg.trend === 'rising') {
    score += 15;
    factors.push({ label: 'Registration trend', impact: 'positive', value: `Up ${reg.velocityChangePct}% WoW` });
  } else if (reg.trend === 'falling') {
    score -= 15;
    factors.push({ label: 'Registration trend', impact: 'negative', value: `Down ${Math.abs(reg.velocityChangePct)}% WoW` });
  } else {
    factors.push({ label: 'Registration trend', impact: 'neutral', value: 'Stable' });
  }

  // Fill rate
  if (reg.fillRate > 75) {
    score += 15;
    factors.push({ label: 'Fill rate', impact: 'positive', value: `${reg.fillRate.toFixed(0)}%` });
  } else if (reg.fillRate > 40) {
    score += 5;
    factors.push({ label: 'Fill rate', impact: 'neutral', value: `${reg.fillRate.toFixed(0)}%` });
  } else if (event.capacity && event.status === 'published') {
    score -= 10;
    factors.push({ label: 'Fill rate', impact: 'negative', value: `${reg.fillRate.toFixed(0)}%` });
  }

  // Invitation effectiveness
  if (funnel.invitationsSent > 0) {
    if (funnel.acceptRate > 40) {
      score += 10;
      factors.push({ label: 'Invitation accept rate', impact: 'positive', value: `${funnel.acceptRate}%` });
    } else if (funnel.acceptRate < 15 && funnel.invitationsSent > 10) {
      score -= 10;
      factors.push({ label: 'Invitation accept rate', impact: 'negative', value: `${funnel.acceptRate}%` });
    } else {
      factors.push({ label: 'Invitation accept rate', impact: 'neutral', value: `${funnel.acceptRate}%` });
    }
  }

  // Time pressure
  if (tl.daysUntilEvent > 0 && tl.daysUntilEvent <= 3 && event.status === 'published') {
    factors.push({ label: 'Days until event', impact: 'neutral', value: `${tl.daysUntilEvent}d` });
  } else if (tl.daysUntilEvent > 0 && tl.daysUntilEvent <= 7 && event.status === 'published') {
    factors.push({ label: 'Final week countdown', impact: 'neutral', value: `${tl.daysUntilEvent} days left` });
  }

  // This week activity
  if (reg.thisWeekCount > 0) {
    factors.push({ label: 'This week registrations', impact: reg.thisWeekCount > reg.lastWeekCount ? 'positive' : 'neutral', value: reg.thisWeekCount.toString() });
  }

  // Weekly velocity
  if (reg.weeklyVelocity > 0) {
    factors.push({ label: 'Weekly velocity', impact: 'neutral', value: `${reg.weeklyVelocity.toFixed(1)}/week` });
  }

  // Status adjustments
  if (event.status === 'completed') score = Math.max(score, 40);
  if (event.status === 'cancelled') score = 10;
  if (event.status === 'draft') score = Math.min(score, 55);

  score = Math.min(100, Math.max(0, score));

  const label = score >= 70 ? 'Strong' : score >= 45 ? 'Moderate' : score >= 25 ? 'Weak' : 'Critical';
  const trend = reg.trend;

  return { score, trend, label, factors };
}

function computeRegistrationPatterns(attendees: AttendeeInput[]): RegistrationPattern {
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const shortDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const counts = new Array(7).fill(0);
  const dates: number[] = [];

  for (const a of active) {
    const d = new Date(a.registrationDate);
    counts[d.getDay()]++;
    dates.push(d.getTime());
  }

  const total = active.length || 1;
  const dayOfWeek = days.map((day, i) => ({
    day,
    shortDay: shortDays[i],
    count: counts[i],
    pctOfTotal: Math.round((counts[i] / total) * 100),
  }));

  const peakIdx = counts.indexOf(Math.max(...counts));
  const peakDay = days[peakIdx];

  // Average time between registrations
  let avgTimeBetweenRegistrations: number | null = null;
  if (dates.length >= 2) {
    dates.sort((a, b) => a - b);
    const gaps = [];
    for (let i = 1; i < dates.length; i++) gaps.push(dates[i] - dates[i - 1]);
    avgTimeBetweenRegistrations = Math.round(gaps.reduce((s, g) => s + g, 0) / gaps.length / DAY_MS * 10) / 10;
  }

  // Streak days (consecutive days with registrations)
  const daySet = new Set<string>();
  for (const a of active) {
    const d = new Date(a.registrationDate);
    daySet.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }
  const dayKeys = [...daySet].sort();
  let maxStreak = 0;
  let currentStreak = 1;
  for (let i = 1; i < dayKeys.length; i++) {
    const prev = new Date(dayKeys[i - 1]);
    const curr = new Date(dayKeys[i]);
    if (curr.getTime() - prev.getTime() <= DAY_MS * 1.5) {
      currentStreak++;
      maxStreak = Math.max(maxStreak, currentStreak);
    } else {
      currentStreak = 1;
    }
  }
  if (dayKeys.length > 0 && maxStreak === 0) maxStreak = 1;

  // Active days percentage
  const totalDays = dates.length >= 2
    ? Math.max(1, Math.floor((dates[dates.length - 1] - dates[0]) / DAY_MS))
    : 1;
  const activeDaysPct = Math.round((daySet.size / totalDays) * 100);

  // Burst detection (3+ registrations in a single day)
  const dayCounts = new Map<string, number>();
  for (const a of active) {
    const d = new Date(a.registrationDate);
    const key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    dayCounts.set(key, (dayCounts.get(key) ?? 0) + 1);
  }
  let burstDetected = false;
  let burstDescription: string | null = null;
  for (const [day, count] of dayCounts) {
    if (count >= 3) {
      burstDetected = true;
      burstDescription = `${count} registrations on ${day}`;
      break;
    }
  }

  return { dayOfWeek, peakDay, avgTimeBetweenRegistrations, streakDays: maxStreak, activeDaysPct, burstDetected, burstDescription };
}

function computeTicketAnalysis(tickets: TicketTierInput[]): TicketAnalysis {
  const activeTiers = tickets.filter((t) => t.soldCount > 0 || t.isActive);
  const totalSold = activeTiers.reduce((s, t) => s + t.soldCount, 0) || 1;
  const totalRevenue = activeTiers.reduce((s, t) => s + t.price * t.soldCount, 0);

  const tiers = activeTiers.map((t) => ({
    name: t.name,
    price: t.price,
    sold: t.soldCount,
    capacity: t.capacity,
    revenue: t.price * t.soldCount,
    pctOfSales: Math.round((t.soldCount / totalSold) * 100),
  }));

  const prices = activeTiers.filter((t) => t.soldCount > 0).map((t) => t.price);
  const sortedPrices = [...prices].sort((a, b) => a - b);
  const avgPrice = prices.length > 0 ? prices.reduce((s, p) => s + p, 0) / prices.length : 0;
  const medianPrice = sortedPrices.length > 0 ? sortedPrices[Math.floor(sortedPrices.length / 2)] : 0;
  const sweetSpot = Math.round(medianPrice * 1.1 * 100) / 100;

  const bestTier = tiers.reduce((best, t) => t.sold > best.sold ? t : best, tiers[0] ?? { name: null } as any);

  // Revenue concentration
  const topTier = tiers.reduce((best, t) => t.revenue > best.revenue ? t : best, tiers[0] ?? { revenue: 0, name: '' } as any);
  const topPct = totalRevenue > 0 ? Math.round((topTier.revenue / totalRevenue) * 100) : 0;
  const revenueConcentration = topPct > 70 ? 'high' : topPct > 40 ? 'moderate' : 'balanced';

  return {
    tiers,
    avgPrice: Math.round(avgPrice * 100) / 100,
    medianPrice: Math.round(medianPrice * 100) / 100,
    sweetSpot,
    bestSeller: bestTier?.name ?? null,
    revenueConcentration,
  };
}

export function computeSparklineData(attendees: AttendeeInput[], daysSinceCreated: number): SparklinePoint[] {
  const active = attendees.filter((a) => a.status !== 'cancelled');
  const days = Math.min(daysSinceCreated, 60); // cap at 60 days
  if (days < 2) return [];

  const now = new Date();
  const data: SparklinePoint[] = [];

  for (let i = days - 1; i >= 0; i--) {
    const dayStart = new Date(now.getTime() - (i + 1) * DAY_MS);
    const dayEnd = new Date(now.getTime() - i * DAY_MS);
    const dayRegistrations = active.filter((a) => {
      const d = new Date(a.registrationDate).getTime();
      return d >= dayStart.getTime() && d < dayEnd.getTime();
    });
    data.push({
      day: days - i,
      count: dayRegistrations.length,
      revenue: dayRegistrations.reduce((s, a) => s + a.ticketPrice, 0),
    });
  }

  return data;
}

function computeBenchmarks(event: EventInput, att: AttendeeMetrics, funnel: FunnelMetrics, reg: RegistrationPace, revenue: RevenueMetrics): Benchmark[] {
  const benchmarks: Benchmark[] = [];

  // Average attendance rate (industry: ~60-70% of registrants for nonprofits)
  if (event.status === 'completed' && att.total > 0) {
    const yours = att.checkInRate;
    const industry = 65;
    const delta = yours - industry;
    benchmarks.push({
      metric: 'Check-in Rate',
      yours: `${yours}%`,
      industry: `${industry}%`,
      delta: Math.round(delta),
      verdict: delta > 5 ? 'above' : delta < -5 ? 'below' : 'at',
      insight: delta > 5 ? 'Strong turnout — your audience engagement is above average.' : delta < -5 ? 'Below typical check-in rates. Review reminder cadence and accessibility.' : 'On par with industry norms for nonprofit events.',
    });
  }

  // No-show rate (industry: ~20-30%)
  if (event.status === 'completed' && att.total > 0) {
    const yours = att.noShowRate;
    const industry = 25;
    const delta = industry - yours; // lower is better
    benchmarks.push({
      metric: 'No-Show Rate',
      yours: `${yours}%`,
      industry: `${industry}%`,
      delta: Math.round(delta),
      verdict: delta > 5 ? 'above' : delta < -5 ? 'below' : 'at',
      insight: delta > 5 ? 'Excellent — fewer no-shows than industry average.' : delta < -5 ? 'Higher than typical no-show rates. Consider deposits or confirmation emails.' : 'Typical for nonprofit events.',
    });
  }

  // Invitation open rate (industry: ~25-35%)
  if (funnel.invitationsSent > 5) {
    const yours = funnel.openRate;
    const industry = 30;
    const delta = yours - industry;
    benchmarks.push({
      metric: 'Invitation Open Rate',
      yours: `${yours}%`,
      industry: `${industry}%`,
      delta: Math.round(delta),
      verdict: delta > 5 ? 'above' : delta < -5 ? 'below' : 'at',
      insight: delta > 5 ? 'Strong open rate — your subject lines and sender reputation are effective.' : delta < -5 ? 'Below average. Test subject lines, send timing, and sender name.' : 'Typical for event invitation emails.',
    });
  }

  // Invitation accept rate (industry: ~15-25%)
  if (funnel.invitationsSent > 5) {
    const yours = funnel.acceptRate;
    const industry = 20;
    const delta = yours - industry;
    benchmarks.push({
      metric: 'RSVP Accept Rate',
      yours: `${yours}%`,
      industry: `${industry}%`,
      delta: Math.round(delta),
      verdict: delta > 5 ? 'above' : delta < -5 ? 'below' : 'at',
      insight: delta > 5 ? 'Above-average acceptance — your event proposition resonates.' : delta < -5 ? 'Below typical. Consider event timing, value proposition, or audience targeting.' : 'Consistent with nonprofit event RSVP norms.',
    });
  }

  // Revenue per attendee (industry varies widely, benchmark $75 for mid-range)
  if (att.total > 0 && revenue.totalRevenue > 0) {
    const yours = att.revenuePerAttendee;
    const industry = 75;
    const delta = Math.round(((yours - industry) / industry) * 100);
    benchmarks.push({
      metric: 'Revenue per Attendee',
      yours: `$${Math.round(yours)}`,
      industry: `$${industry}`,
      delta,
      verdict: delta > 10 ? 'above' : delta < -10 ? 'below' : 'at',
      insight: delta > 10 ? 'Strong per-attendee revenue — your pricing and upsells are working.' : delta < -10 ? 'Below benchmark. Consider premium ticket tiers or add-on opportunities.' : 'In line with typical nonprofit event monetization.',
    });
  }

  return benchmarks;
}

function detectRisks(event: EventInput, tl: TimelineInfo, reg: RegistrationPace, funnel: FunnelMetrics, att: AttendeeMetrics): RiskSignal[] {
  const risks: RiskSignal[] = [];
  if (event.status === 'published' && event.capacity && reg.fillRate < 50 && tl.daysUntilEvent <= 7 && tl.daysUntilEvent > 0)
    risks.push({ severity: 'high', title: 'Low fill rate near event', detail: `Only ${reg.fillRate.toFixed(0)}% filled with ${tl.daysUntilEvent} days to go.` });
  if (funnel.invitationsSent > 10 && funnel.declineRate > 40)
    risks.push({ severity: 'high', title: 'High decline rate', detail: `${funnel.declineRate}% of invitees have declined.` });
  if (!reg.isFirstWeek && reg.velocityChangePct < -30)
    risks.push({ severity: 'high', title: 'Registration velocity declining', detail: `Registrations dropped ${Math.abs(reg.velocityChangePct)}% week-over-week.` });
  if (event.capacity && reg.projectedAttendance > event.capacity * 1.1)
    risks.push({ severity: 'medium', title: 'Over-capacity risk', detail: `Projected ${reg.projectedAttendance} attendees vs ${event.capacity} capacity.` });
  if (event.status === 'published' && att.total === 0 && tl.daysSinceCreated > 3)
    risks.push({ severity: 'high', title: 'No registrations', detail: `Event published ${tl.daysSinceCreated} days ago with zero registrations.` });
  if (att.cancellationRate > 20)
    risks.push({ severity: 'medium', title: 'High cancellation rate', detail: `${att.cancellationRate}% of registrants have cancelled.` });
  if (event.status === 'completed' && att.noShowRate > 30)
    risks.push({ severity: 'medium', title: 'High no-show rate', detail: `${att.noShowRate}% of registrants were no-shows.` });
  if (tl.isOverdue)
    risks.push({ severity: 'high', title: 'Event overdue', detail: 'Event is past its start date but still published.' });
  if (event.status === 'draft' && !event.startDate)
    risks.push({ severity: 'low', title: 'No event date', detail: 'Set a start date to publish.' });
  if (event.status === 'draft' && !event.capacity)
    risks.push({ severity: 'low', title: 'No capacity set', detail: 'Set capacity for better planning.' });
  return risks;
}

function detectOpportunities(event: EventInput, tl: TimelineInfo, reg: RegistrationPace, funnel: FunnelMetrics, att: AttendeeMetrics): Opportunity[] {
  const opps: Opportunity[] = [];
  if (event.capacity && reg.fillRate > 85)
    opps.push({ impact: 'high', title: 'Near sellout', detail: `${reg.fillRate.toFixed(0)}% filled — consider adding capacity or enabling waitlist.`, actionLabel: 'Enable waitlist' });
  if (funnel.maybe > 0 && funnel.invitationsSent > 0 && (funnel.maybe / funnel.invitationsSent) * 100 > 20)
    opps.push({ impact: 'high', title: 'High "maybe" count', detail: `${funnel.maybe} undecided invitees — a follow-up could convert them.`, actionLabel: 'Draft follow-up' });
  if (reg.trend === 'rising' && event.status === 'published')
    opps.push({ impact: 'medium', title: 'Rising momentum', detail: `Registrations up ${reg.velocityChangePct}% — capitalize with social media.`, actionLabel: 'Share event' });
  if (event.status === 'completed') {
    opps.push({ impact: 'high', title: 'Post-event follow-up', detail: 'Send thank-you emails and share impact report.', actionLabel: 'Draft thank-you' });
    opps.push({ impact: 'medium', title: 'Template opportunity', detail: 'Save as template for recurring events.' });
  }
  if (att.returningDonors > 0 && att.total > 0 && att.returningDonors / att.total > 0.3)
    opps.push({ impact: 'high', title: 'Strong donor attendance', detail: `${att.returningDonors} known donors attending — stewardship opportunity.`, actionLabel: 'View donor attendees' });
  if (funnel.invitationsSent === 0 && event.status === 'published' && att.total < 5)
    opps.push({ impact: 'high', title: 'Send invitations', detail: 'No invitations sent yet — reach out to your donor base.', actionLabel: 'Send invitations' });
  if (event.status === 'published' && tl.daysUntilEvent <= 3 && tl.daysUntilEvent > 0)
    opps.push({ impact: 'medium', title: 'Last-minute push', detail: 'Final days — send a reminder to contacts who haven\'t registered.', actionLabel: 'Draft reminder' });
  return opps;
}

function projectScenarios(event: EventInput, reg: RegistrationPace, att: AttendeeMetrics): Scenario[] {
  const avgPrice = att.avgTicketPrice || (event.ticketRevenue / Math.max(1, att.total));
  return [
    {
      label: 'Current trajectory',
      description: 'Based on current registration velocity.',
      projectedAttendance: reg.projectedAttendance,
      projectedRevenue: Math.round(reg.projectedAttendance * avgPrice * 100) / 100,
      tag: 'likely',
    },
    {
      label: 'With outreach push (+30%)',
      description: 'If a targeted campaign boosts registrations by 30%.',
      projectedAttendance: Math.round(reg.projectedAttendance * 1.3),
      projectedRevenue: Math.round(reg.projectedAttendance * 1.3 * avgPrice * 100) / 100,
      tag: 'possible',
    },
    {
      label: 'Viral growth (+60%)',
      description: 'If social sharing drives a registration surge.',
      projectedAttendance: Math.round(reg.projectedAttendance * 1.6),
      projectedRevenue: Math.round(reg.projectedAttendance * 1.6 * avgPrice * 100) / 100,
      tag: 'stretch',
    },
  ];
}

function buildSummary(event: EventInput, a: Omit<EventAnalysis, 'summary' | 'suggestions'>): string {
  const lines: string[] = [];
  if (event.status === 'draft') {
    lines.push(`**${event.name}** is in draft.`);
    if (!event.startDate) lines.push('No date set yet.');
    return lines.join(' ');
  }
  if (event.status === 'cancelled') {
    lines.push(`**${event.name}** has been cancelled.`);
    if (a.attendees.total > 0) lines.push(`${a.attendees.total} registrants were affected.`);
    return lines.join(' ');
  }
  if (event.status === 'completed') {
    lines.push(`**${event.name}** is complete.`);
    lines.push(`**${a.attendees.checkedIn}** of **${a.attendees.total}** checked in (${a.attendees.checkInRate}%).`);
    if (a.revenue.totalRevenue > 0) lines.push(`Revenue: **$${Math.round(a.revenue.totalRevenue).toLocaleString()}**.`);
    return lines.join(' ');
  }
  lines.push(`**${event.name}** is live.`);
  if (event.capacity) lines.push(`**${a.registration.fillRate.toFixed(0)}%** filled (${a.attendees.total}/${event.capacity}).`);
  else lines.push(`**${a.attendees.total}** registered.`);
  if (a.timeline.daysUntilEvent > 0 && a.timeline.daysUntilEvent !== Infinity) lines.push(`**${a.timeline.daysUntilEvent}** days until event.`);
  if (a.revenue.totalRevenue > 0) lines.push(`Revenue: **$${Math.round(a.revenue.totalRevenue).toLocaleString()}**.`);
  return lines.join(' ');
}

function buildSuggestions(event: EventInput, a: Omit<EventAnalysis, 'suggestions'>): string[] {
  const s: string[] = [];
  if (event.status === 'draft') {
    if (!event.startDate) s.push('Set an event date.');
    if (!event.capacity) s.push('Define capacity.');
    s.push('Publish when ready.');
  } else if (event.status === 'completed') {
    s.push('Send thank-you emails.');
    s.push('Save as template for next time.');
  } else if (event.status === 'published') {
    if (a.funnel.invitationsSent === 0) s.push('Send invitations to boost registrations.');
    if (a.funnel.maybe > 3) s.push(`Follow up with ${a.funnel.maybe} undecided invitees.`);
    if (a.registration.fillRate > 85) s.push('Consider enabling waitlist.');
    if (s.length === 0) s.push('Monitor registration pace.');
  }
  return s.slice(0, 3);
}

// ─── Main Entry Point ───────────────────────────────────────────────────────

export function analyzeEvent(
  event: EventInput,
  attendees: AttendeeInput[],
  invitations: InvitationInput[],
  tickets: TicketTierInput[] = [],
): EventAnalysis {
  const now = new Date();
  const seed = event.name.split('').reduce((s, c) => s + c.charCodeAt(0), 0);
  const timeline = computeTimeline(event, now);
  const registration = computeRegistrationPace(event, attendees, now);
  const funnel = computeFunnel(invitations);
  const att = computeAttendeeMetrics(attendees, event);
  const revenue = computeRevenue(event, attendees, timeline);
  const risks = detectRisks(event, timeline, registration, funnel, att);
  const opportunities = detectOpportunities(event, timeline, registration, funnel, att);
  const scenarios = projectScenarios(event, registration, att);
  const momentum = computeMomentum(event, registration, funnel, timeline);
  const healthScore = computeHealthScore(event, registration, funnel, att, timeline, momentum);
  const registrationPatterns = computeRegistrationPatterns(attendees);
  const ticketAnalysis = computeTicketAnalysis(tickets);
  const benchmarks = computeBenchmarks(event, att, funnel, registration, revenue);

  let sentiment: Sentiment;
  if (event.status === 'cancelled') sentiment = 'critical';
  else if (event.status === 'completed') {
    if (att.checkInRate > 70) sentiment = 'strong';
    else if (att.checkInRate > 50) sentiment = 'steady';
    else if (att.checkInRate > 30) sentiment = 'concerning';
    else sentiment = 'critical';
  } else if (event.status === 'draft') sentiment = 'steady';
  else {
    const highRisks = risks.filter((r) => r.severity === 'high').length;
    if (highRisks >= 2) sentiment = 'critical';
    else if (highRisks === 1) sentiment = 'concerning';
    else if (registration.trend === 'rising' && registration.fillRate > 40) sentiment = 'strong';
    else sentiment = 'steady';
  }

  const partial = {
    seed, sentiment, fillRate: registration.fillRate, timeline, registration, funnel,
    attendees: att, revenue, risks, opportunities, scenarios, healthScore, momentum,
    registrationPatterns, ticketAnalysis, benchmarks,
  };
  const summary = buildSummary(event, partial as any);
  const suggestions = buildSuggestions(event, { ...partial, summary } as any);

  return { ...partial, summary, suggestions };
}

// ─── React Hook ─────────────────────────────────────────────────────────────

export function useEventAnalysis(
  event: EventInput | null,
  attendees: AttendeeInput[],
  invitations: InvitationInput[],
  tickets: TicketTierInput[] = [],
): EventAnalysis | null {
  return useMemo(() => {
    if (!event) return null;
    return analyzeEvent(event, attendees, invitations, tickets);
  }, [event, attendees, invitations, tickets]);
}
