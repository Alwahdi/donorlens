'use client';

import { formatCurrency, formatDate } from '@/lib/format';
import { pick, V, type EventAnalysis, type EventInput } from '@/lib/event-nlp';
import { SENTIMENT_FULL } from '@/lib/event-detail';
import { N } from './section-helpers';
import type { Event as EventData } from '@dl/api';

// ─── Executive Summary ──────────────────────────────────────────────────────

export function SummaryNarrative({ event, analysis }: { event: EventData; analysis: EventAnalysis }) {
  const { seed: s, attendees, registration, funnel, timeline, momentum, healthScore, revenue } = analysis;

  if (event.status === 'draft') {
    const readyItems: string[] = [];
    const missingItems: string[] = [];
    if (event.startDate) readyItems.push('a scheduled date');
    else missingItems.push('a start date');
    if (event.capacity) readyItems.push(`capacity for ${event.capacity}`);
    else missingItems.push('capacity');
    if (event.description) readyItems.push('a description');
    else missingItems.push('a description');

    return (
      <div className="space-y-1.5">
        <p>
          <N>{event.name}</N> is in draft with {readyItems.length > 0 ? readyItems.join(', ') : 'minimal configuration'}.
          {missingItems.length > 0 && <> Still needs: {missingItems.join(', ')}.</>}
          {' '}Readiness score is <N>{healthScore.overall}/100</N>.
        </p>
        {event.startDate && event.capacity && (
          <p>
            With <N>{timeline.totalPrepDays}</N> days of prep time and capacity for <N>{event.capacity}</N>,
            you&apos;d need approximately <N>{Math.ceil(event.capacity / Math.max(1, timeline.totalPrepDays))}</N> registrations/day
            to fill the venue. {timeline.totalPrepDays > 30
              ? 'A generous window — start outreach early to build momentum.'
              : timeline.totalPrepDays > 14
                ? 'A reasonable timeline. Focus on invitations to your warm list first.'
                : 'A tight window — prioritize direct outreach and social sharing immediately upon publish.'}
          </p>
        )}
      </div>
    );
  }

  if (event.status === 'completed') {
    return (
      <div className="space-y-1.5">
        <p>
          <N>{event.name}</N> is complete with <N>{attendees.checkedIn}</N> of <N>{attendees.total}</N> {pick(s, V.attendees)} checked in
          ({attendees.checkInRate}% check-in rate)
          {revenue.totalRevenue > 0 && <>, generating <N>{formatCurrency(revenue.totalRevenue)}</N> in ticket revenue</>}.
        </p>
        <p>
          {attendees.noShowRate > 25
            ? <>The <N>{attendees.noShowRate}%</N> no-show rate is above the 25% industry benchmark — consider requiring deposits or confirmations for future events.</>
            : attendees.noShowRate > 0
              ? <>The <N>{attendees.noShowRate}%</N> no-show rate is within normal range for nonprofit events.</>
              : <>Zero no-shows — exceptional attendance commitment.</>
          }
          {attendees.cancelled > 0 && <> <N>{attendees.cancelled}</N> cancellations were recorded.</>}
        </p>
      </div>
    );
  }

  if (event.status === 'cancelled') {
    return (
      <div className="space-y-1.5">
        <p>
          <N>{event.name}</N> has been cancelled.
          {attendees.total > 0 && <> <N>{attendees.total}</N> {pick(s, V.attendees)} were affected.</>}
          {revenue.totalRevenue > 0 && <> Consider processing <N>{formatCurrency(revenue.totalRevenue)}</N> in refunds.</>}
        </p>
      </div>
    );
  }

  // Published (active)
  return (
    <div className="space-y-1.5">
      <p>
        <N>{attendees.total}</N> {pick(s, V.attendees)} {pick(s, V.registered)}
        {event.capacity ? <> — <N>{registration.fillRate.toFixed(0)}%</N> of <N>{event.capacity}</N> capacity</> : ''}
        {revenue.totalRevenue > 0 && <>, generating <N>{formatCurrency(revenue.totalRevenue)}</N> in ticket revenue</>}
        {registration.dailyVelocity > 0 && <>, at a pace of <N>{registration.weeklyVelocity.toFixed(1)}</N> per week</>}.
        {' '}Momentum: <span className={SENTIMENT_FULL[analysis.sentiment].color + ' font-medium'}>{momentum.score}/100</span>.
      </p>
      <p>
        {timeline.daysUntilEvent > 0 && timeline.daysUntilEvent !== Infinity && (
          <><N>{timeline.daysUntilEvent}</N> days until the event. </>
        )}
        {event.capacity && registration.projectedAttendance > 0 && (
          registration.projectedAttendance >= event.capacity
            ? <>{pick(s, V.connector)}, projected to reach <N>{registration.projectedAttendance}</N> {pick(s, V.attendees)} — {registration.projectedAttendance > event.capacity * 1.1 ? 'exceeding capacity. Consider a waitlist.' : 'on track to fill.'}</>
            : <>{pick(s, V.connector)}, projected to reach <N>{registration.projectedAttendance}</N> of <N>{event.capacity}</N> — {Math.round((registration.projectedAttendance / event.capacity) * 100)}% of capacity. {registration.projectedAttendance < event.capacity * 0.5 ? 'Boost outreach to improve fill rate.' : 'Solid trajectory.'}</>
        )}
        {funnel.invitationsSent > 0 && funnel.acceptRate > 0 && (
          <> Invitation accept rate: <N>{funnel.acceptRate}%</N>.</>
        )}
      </p>
    </div>
  );
}

// ─── Registration Activity ──────────────────────────────────────────────────

export function SparklineNarrative({ analysis }: { analysis: EventAnalysis }) {
  const { registration, registrationPatterns, seed: s } = analysis;

  return (
    <div className="text-[12px] text-muted-foreground leading-relaxed space-y-1">
      <p>
        Registrations have come in on <N>{registrationPatterns.activeDaysPct}%</N> of active days
        {registrationPatterns.streakDays > 1 && <>, with a best streak of <N>{registrationPatterns.streakDays}</N> consecutive days</>}.
        {' '}{registration.trend === 'rising' && <>Volume is trending upward — capitalize on this momentum.</>}
        {registration.trend === 'falling' && <>Volume has been declining. {pick(s, V.insight)}: consider refreshing outreach or expanding channels.</>}
        {registration.trend === 'stable' && <>Volume has been steady — a consistent {pick(s, V.pace)} to build from.</>}
      </p>
      {registrationPatterns.burstDetected && registrationPatterns.burstDescription && (
        <p>A registration burst was detected ({registrationPatterns.burstDescription}) — identify what triggered this and replicate it.</p>
      )}
    </div>
  );
}

// ─── Registration Patterns ──────────────────────────────────────────────────

export function RegistrationPatternsNarrative({ analysis }: { analysis: EventAnalysis }) {
  const { registrationPatterns, seed: s } = analysis;
  const peakDayData = registrationPatterns.dayOfWeek.reduce((best, d) => d.count > best.count ? d : best);
  const quietDays = registrationPatterns.dayOfWeek.filter((d) => d.count === 0);

  return (
    <div className="text-[13px] leading-relaxed text-muted-foreground space-y-1.5">
      <p>
        <N>{peakDayData.day}s</N> are the peak registration day with <N>{peakDayData.count}</N> sign-up{peakDayData.count !== 1 ? 's' : ''} ({peakDayData.pctOfTotal}% of total).
        {quietDays.length > 0 && (
          <> {quietDays.length === 1
            ? <>{quietDays[0].day}s saw no registrations</>
            : <>{quietDays.length} days ({quietDays.map((d) => d.shortDay).join(', ')}) had no registrations</>
          } — schedule outreach on these days to fill gaps.</>
        )}
      </p>
      {registrationPatterns.avgTimeBetweenRegistrations !== null && (
        <p>
          On average, a new registration arrives every <N>{registrationPatterns.avgTimeBetweenRegistrations}</N> days.
          {registrationPatterns.avgTimeBetweenRegistrations > 3
            ? ' Relatively sparse — more frequent outreach could accelerate sign-ups.'
            : registrationPatterns.avgTimeBetweenRegistrations > 1
              ? ' Moderate cadence — consistent but could be improved.'
              : ' Excellent cadence — registrations are flowing in regularly.'}
        </p>
      )}
    </div>
  );
}

// ─── Funnel Narrative ───────────────────────────────────────────────────────

export function FunnelNarrative({ analysis }: { analysis: EventAnalysis }) {
  const { funnel, seed: s } = analysis;

  if (funnel.invitationsSent === 0) return null;

  return (
    <div className="text-[13px] leading-relaxed text-muted-foreground space-y-1.5">
      <p>
        <N>{funnel.invitationsSent}</N> invitations sent with a <N>{funnel.openRate}%</N> open rate and <N>{funnel.acceptRate}%</N> acceptance rate.
        {funnel.responseRate > 0 && <> Overall response rate: <N>{funnel.responseRate}%</N>.</>}
      </p>
      <p>
        {funnel.maybe > 0 && (
          <><N>{funnel.maybe}</N> invitees are undecided — a targeted follow-up could convert them. </>
        )}
        {funnel.declined > 0 && funnel.declineRate > 30 && (
          <>The <N>{funnel.declineRate}%</N> decline rate {pick(s, V.suggest)} the event may not be resonating with this audience segment. </>
        )}
        {funnel.pending > 0 && (
          <><N>{funnel.pending}</N> invitations are still awaiting response.</>
        )}
      </p>
    </div>
  );
}

// ─── Ticket Intelligence ────────────────────────────────────────────────────

export function TicketNarrative({ analysis }: { analysis: EventAnalysis }) {
  const { ticketAnalysis, seed: s } = analysis;

  if (ticketAnalysis.tiers.length === 0) return null;

  return (
    <div className="text-[13px] leading-relaxed text-muted-foreground space-y-1.5">
      <p>
        {ticketAnalysis.tiers.length} ticket tier{ticketAnalysis.tiers.length !== 1 ? 's' : ''} available
        {ticketAnalysis.bestSeller && <>, with <N>{ticketAnalysis.bestSeller}</N> as the top seller</>}.
        {ticketAnalysis.avgPrice > 0 && <> Average ticket price: <N>{formatCurrency(ticketAnalysis.avgPrice)}</N>.</>}
        {ticketAnalysis.sweetSpot > 0 && <> Sweet spot: <N>{formatCurrency(ticketAnalysis.sweetSpot)}</N>.</>}
      </p>
      <p>
        Revenue concentration is <N>{ticketAnalysis.revenueConcentration}</N>.
        {ticketAnalysis.revenueConcentration === 'high' && ' Most revenue comes from a single tier — consider promoting lower tiers or adding value to them.'}
        {ticketAnalysis.revenueConcentration === 'balanced' && ' Revenue is well-distributed across tiers — healthy pricing strategy.'}
      </p>
    </div>
  );
}

// ─── Health Score Narrative ─────────────────────────────────────────────────

export function HealthScoreNarrative({ analysis }: { analysis: EventAnalysis }) {
  const { healthScore, seed: s } = analysis;
  const { components } = healthScore;

  const labelMap: Record<string, string> = {
    fillRate: 'fill rate',
    outreach: 'outreach effectiveness',
    engagement: 'attendee engagement',
    logistics: 'event readiness',
    momentum: 'registration momentum',
  };

  const strongest = Object.entries(components).reduce((best, [k, v]) => v > best[1] ? [k, v] : best, ['', 0]);
  const weakest = Object.entries(components).reduce((worst, [k, v]) => v < worst[1] ? [k, v] : worst, ['', 100]);

  return (
    <p>
      Overall health: <N>{healthScore.overall}/100</N>.
      {strongest[0] && <> Strongest: {labelMap[strongest[0]] ?? strongest[0]} at <N>{strongest[1]}/100</N>.</>}
      {weakest[0] && weakest[0] !== strongest[0] && <> Focus area: {labelMap[weakest[0]] ?? weakest[0]} at <N>{weakest[1]}/100</N>.</>}
      {healthScore.overall >= 70
        ? <> The event is in {pick(s, V.healthy)} shape across most dimensions.</>
        : healthScore.overall >= 45
          ? <> Mixed performance — targeted improvements on weaker areas would meaningfully improve outcomes.</>
          : <> Several dimensions need attention. Focus first on {labelMap[weakest[0]] ?? 'the lowest-scoring area'} for maximum impact.</>
      }
    </p>
  );
}
