/**
 * Event NLP Engine — deterministic analysis for events.
 * Pure computation, zero API calls.
 */

const DAY_MS = 86_400_000;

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
}

export interface Scenario {
  label: string;
  description: string;
  projectedAttendance: number;
  projectedRevenue: number;
}

export interface EventAnalysis {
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
  const thisWeek = active.filter((a) => new Date(a.registrationDate) >= weekAgo);
  const lastWeek = active.filter((a) => {
    const d = new Date(a.registrationDate);
    return d >= twoWeeksAgo && d < weekAgo;
  });

  const thisWeekCount = thisWeek.length;
  const lastWeekCount = lastWeek.length;
  const isFirstWeek = daysActive <= 7;

  let velocityChangePct = 0;
  if (lastWeekCount > 0) {
    velocityChangePct = ((thisWeekCount - lastWeekCount) / lastWeekCount) * 100;
  }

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
    total,
    checkedIn,
    cancelled,
    noShow,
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

function detectRisks(
  event: EventInput,
  timeline: TimelineInfo,
  reg: RegistrationPace,
  funnel: FunnelMetrics,
  att: AttendeeMetrics
): RiskSignal[] {
  const risks: RiskSignal[] = [];

  if (event.status === 'published' && event.capacity && reg.fillRate < 50 && timeline.daysUntilEvent <= 7 && timeline.daysUntilEvent > 0) {
    risks.push({ severity: 'high', title: 'Low fill rate near event', detail: `Only ${reg.fillRate.toFixed(0)}% filled with ${timeline.daysUntilEvent} days to go.` });
  }

  if (funnel.invitationsSent > 10 && funnel.declineRate > 40) {
    risks.push({ severity: 'high', title: 'High decline rate', detail: `${funnel.declineRate}% of invitees have declined.` });
  }

  if (!reg.isFirstWeek && reg.velocityChangePct < -30) {
    risks.push({ severity: 'high', title: 'Registration velocity declining', detail: `Registrations dropped ${Math.abs(reg.velocityChangePct)}% week-over-week.` });
  }

  if (event.capacity && reg.projectedAttendance > event.capacity * 1.1) {
    risks.push({ severity: 'medium', title: 'Over-capacity risk', detail: `Projected ${reg.projectedAttendance} attendees vs ${event.capacity} capacity.` });
  }

  if (event.status === 'published' && att.total === 0 && timeline.daysSinceCreated > 3) {
    risks.push({ severity: 'high', title: 'No registrations', detail: `Event published ${timeline.daysSinceCreated} days ago with zero registrations.` });
  }

  if (att.cancellationRate > 20) {
    risks.push({ severity: 'medium', title: 'High cancellation rate', detail: `${att.cancellationRate}% of registrants have cancelled.` });
  }

  if (event.status === 'completed' && att.noShowRate > 30) {
    risks.push({ severity: 'medium', title: 'High no-show rate', detail: `${att.noShowRate}% of registrants were no-shows.` });
  }

  if (timeline.isOverdue) {
    risks.push({ severity: 'high', title: 'Event overdue', detail: 'Event is past its start date but still published.' });
  }

  if (event.status === 'draft' && !event.startDate) {
    risks.push({ severity: 'low', title: 'No event date', detail: 'Set a start date to publish the event.' });
  }

  if (event.status === 'draft' && !event.capacity) {
    risks.push({ severity: 'low', title: 'No capacity set', detail: 'Set capacity for better planning and analytics.' });
  }

  return risks;
}

function detectOpportunities(
  event: EventInput,
  timeline: TimelineInfo,
  reg: RegistrationPace,
  funnel: FunnelMetrics,
  att: AttendeeMetrics
): Opportunity[] {
  const opps: Opportunity[] = [];

  if (event.capacity && reg.fillRate > 85) {
    opps.push({ impact: 'high', title: 'Near sellout', detail: `${reg.fillRate.toFixed(0)}% filled — consider adding capacity or enabling waitlist.` });
  }

  if (funnel.maybe > 0 && funnel.invitationsSent > 0 && (funnel.maybe / funnel.invitationsSent) * 100 > 20) {
    opps.push({ impact: 'high', title: 'High "maybe" count', detail: `${funnel.maybe} undecided invitees — a follow-up could convert them.` });
  }

  if (reg.trend === 'rising' && event.status === 'published') {
    opps.push({ impact: 'medium', title: 'Rising momentum', detail: `Registrations up ${reg.velocityChangePct}% — capitalize with social media promotion.` });
  }

  if (event.status === 'completed') {
    opps.push({ impact: 'high', title: 'Post-event follow-up', detail: 'Send thank-you emails and share impact report.' });
    opps.push({ impact: 'medium', title: 'Template opportunity', detail: 'Save as template for recurring events.' });
  }

  if (att.returningDonors > 0 && att.total > 0 && att.returningDonors / att.total > 0.3) {
    opps.push({ impact: 'high', title: 'Strong donor attendance', detail: `${att.returningDonors} known donors attending — stewardship opportunity.` });
  }

  if (funnel.invitationsSent > 10 && funnel.openRate < 30 && funnel.acceptRate > 50) {
    opps.push({ impact: 'medium', title: 'Low open, high accept', detail: 'Invitation subject lines need improvement — those who open tend to accept.' });
  }

  if (event.capacity && reg.fillRate > 95 && timeline.daysUntilEvent > 3) {
    opps.push({ impact: 'high', title: 'Premium tier opportunity', detail: 'Event nearly sold out — consider adding a VIP/premium ticket tier.' });
  }

  if (funnel.invitationsSent === 0 && event.status === 'published' && att.total < 5) {
    opps.push({ impact: 'high', title: 'Send invitations', detail: 'No invitations sent yet — reach out to your donor base.' });
  }

  return opps;
}

function projectScenarios(event: EventInput, reg: RegistrationPace, att: AttendeeMetrics): Scenario[] {
  const avgPrice = att.avgTicketPrice || (event.ticketRevenue / Math.max(1, att.total));
  const scenarios: Scenario[] = [];

  scenarios.push({
    label: 'Current trajectory',
    description: 'Based on current registration velocity.',
    projectedAttendance: reg.projectedAttendance,
    projectedRevenue: Math.round(reg.projectedAttendance * avgPrice * 100) / 100,
  });

  const boosted = Math.round(reg.projectedAttendance * 1.3);
  scenarios.push({
    label: 'With marketing push (+30%)',
    description: 'If outreach efforts boost registrations by 30%.',
    projectedAttendance: boosted,
    projectedRevenue: Math.round(boosted * avgPrice * 100) / 100,
  });

  return scenarios;
}

function buildSummary(event: EventInput, a: Omit<EventAnalysis, 'summary' | 'suggestions'>): string {
  const lines: string[] = [];
  const name = event.name;

  if (event.status === 'draft') {
    lines.push(`**${name}** is in draft.`);
    if (!event.startDate) lines.push('No date set yet.');
    if (!event.capacity) lines.push('No capacity defined.');
    return lines.join(' ');
  }

  if (event.status === 'cancelled') {
    lines.push(`**${name}** has been cancelled.`);
    if (a.attendees.total > 0) lines.push(`${a.attendees.total} registrants were affected.`);
    return lines.join(' ');
  }

  if (event.status === 'completed') {
    lines.push(`**${name}** is complete.`);
    lines.push(`**${a.attendees.checkedIn}** of **${a.attendees.total}** registrants checked in (${a.attendees.checkInRate}%).`);
    if (a.revenue.totalRevenue > 0) lines.push(`Revenue: **$${Math.round(a.revenue.totalRevenue).toLocaleString()}**.`);
    if (a.attendees.noShowRate > 20) lines.push(`⚠️ ${a.attendees.noShowRate}% no-show rate.`);
    return lines.join(' ');
  }

  // Published / active
  lines.push(`**${name}** is live.`);

  if (event.capacity) {
    lines.push(`**${a.registration.fillRate.toFixed(0)}%** filled (${a.attendees.total}/${event.capacity}).`);
  } else {
    lines.push(`**${a.attendees.total}** registered.`);
  }

  if (a.timeline.daysUntilEvent > 0 && a.timeline.daysUntilEvent !== Infinity) {
    lines.push(`**${a.timeline.daysUntilEvent}** days until event.`);
  }

  if (a.registration.trend === 'rising') {
    lines.push(`📈 Registrations trending up (${a.registration.velocityChangePct}% WoW).`);
  } else if (a.registration.trend === 'falling') {
    lines.push(`📉 Registrations slowing (${a.registration.velocityChangePct}% WoW).`);
  }

  if (a.revenue.totalRevenue > 0) {
    lines.push(`Revenue so far: **$${Math.round(a.revenue.totalRevenue).toLocaleString()}**.`);
  }

  if (a.funnel.invitationsSent > 0) {
    lines.push(`Invitations: ${a.funnel.invitationsSent} sent, ${a.funnel.accepted} accepted, ${a.funnel.declined} declined.`);
  }

  const highRisks = a.risks.filter((r) => r.severity === 'high');
  if (highRisks.length > 0) {
    lines.push(`\n**Risks:** ${highRisks.map((r) => r.title).join(', ')}.`);
  }

  const highOpps = a.opportunities.filter((o) => o.impact === 'high');
  if (highOpps.length > 0) {
    lines.push(`**Opportunities:** ${highOpps.map((o) => o.title).join(', ')}.`);
  }

  return lines.join(' ');
}

function buildSuggestions(event: EventInput, a: Omit<EventAnalysis, 'suggestions'>): string[] {
  const suggestions: string[] = [];

  if (event.status === 'draft') {
    if (!event.startDate) suggestions.push('Set an event date to proceed.');
    if (!event.capacity) suggestions.push('Define capacity for better planning.');
    suggestions.push('Publish the event when ready.');
    return suggestions.slice(0, 3);
  }

  if (event.status === 'completed') {
    suggestions.push('Send thank-you emails to attendees.');
    if (a.attendees.noShowRate > 20) suggestions.push('Review no-show patterns — consider deposits or reminders.');
    suggestions.push('Save this event as a template for next time.');
    return suggestions.slice(0, 3);
  }

  if (event.status === 'cancelled') {
    suggestions.push('Consider rescheduling with a new date.');
    return suggestions;
  }

  // Published
  if (a.funnel.invitationsSent === 0) {
    suggestions.push('Send invitations to boost registrations.');
  }

  if (a.funnel.maybe > 3) {
    suggestions.push(`Follow up with ${a.funnel.maybe} undecided invitees.`);
  }

  if (a.registration.fillRate < 30 && a.timeline.daysUntilEvent <= 14) {
    suggestions.push('Boost promotion — event is under 30% filled with less than 2 weeks out.');
  }

  if (a.registration.fillRate > 85) {
    suggestions.push('Consider enabling waitlist — nearly at capacity.');
  }

  if (a.registration.trend === 'falling') {
    suggestions.push('Registration momentum declining — consider a reminder campaign.');
  }

  if (a.registration.trend === 'rising') {
    suggestions.push('Momentum is strong — share on social media to amplify.');
  }

  if (suggestions.length === 0) {
    suggestions.push('Monitor registration pace leading up to event day.');
  }

  return suggestions.slice(0, 3);
}

// ─── Main Entry Point ───────────────────────────────────────────────────────

export function analyzeEvent(
  event: EventInput,
  attendees: AttendeeInput[],
  invitations: InvitationInput[]
): EventAnalysis {
  const now = new Date();
  const timeline = computeTimeline(event, now);
  const registration = computeRegistrationPace(event, attendees, now);
  const funnel = computeFunnel(invitations);
  const att = computeAttendeeMetrics(attendees, event);
  const revenue = computeRevenue(event, attendees, timeline);
  const risks = detectRisks(event, timeline, registration, funnel, att);
  const opportunities = detectOpportunities(event, timeline, registration, funnel, att);
  const scenarios = projectScenarios(event, registration, att);

  // Sentiment
  let sentiment: Sentiment;
  if (event.status === 'cancelled') {
    sentiment = 'critical';
  } else if (event.status === 'completed') {
    if (att.checkInRate > 70) sentiment = 'strong';
    else if (att.checkInRate > 50) sentiment = 'steady';
    else if (att.checkInRate > 30) sentiment = 'concerning';
    else sentiment = 'critical';
  } else if (event.status === 'draft') {
    sentiment = 'steady';
  } else {
    const highRisks = risks.filter((r) => r.severity === 'high').length;
    if (highRisks >= 2) sentiment = 'critical';
    else if (highRisks === 1) sentiment = 'concerning';
    else if (registration.trend === 'rising' && registration.fillRate > 40) sentiment = 'strong';
    else sentiment = 'steady';
  }

  const partial = {
    sentiment,
    fillRate: registration.fillRate,
    timeline,
    registration,
    funnel,
    attendees: att,
    revenue,
    risks,
    opportunities,
    scenarios,
  };

  const summary = buildSummary(event, partial as any);
  const suggestions = buildSuggestions(event, { ...partial, summary } as any);

  return { ...partial, summary, suggestions };
}
