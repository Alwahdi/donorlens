'use client';

import { use, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui';
import {
  ChevronRight,
  Target,
  Zap,
  Users,
  ShieldAlert,
  Lightbulb,
  GitBranch,
  TrendingUp,
  Ticket,
  Gauge,
  Calendar,
  Scale,
  Mail,
  UserCheck,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import {
  useEventQuery,
  useEventStatsQuery,
  useEventAttendeesQuery,
  useEventTicketsQuery,
  useEventListQuery,
  useInvitationListQuery,
} from '@dl/api';
import type { Event as EventData, EventAttendee, EventTicket } from '@dl/api';
import type { EventInvitation } from '@dl/api';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import {
  analyzeEvent,
  computeSparklineData,
  pick,
  V,
  type EventAnalysis,
  type AttendeeInput,
  type InvitationInput,
  type TicketTierInput,
} from '@/lib/event-nlp';
import { SENTIMENT_FULL, RISK_STYLES, OPPORTUNITY_STYLES } from '@/lib/event-detail';
import {
  N,
  SectionHeader,
  Divider,
  AnalyzingState,
  stagger,
  fadeUp,
  RegistrationSparkline,
  SummaryNarrative,
  SparklineNarrative,
  RegistrationPatternsNarrative,
  FunnelNarrative,
  TicketNarrative,
  HealthScoreNarrative,
  EventReportHero,
  ReportShell,
  ReportFooter,
} from '@/components/events/ai';

// ─── Health Bar ──────────────────────────────────────────────────────────────

function HealthBar({ label, score, delay = 0 }: { label: string; score: number; delay?: number }) {
  const color =
    score >= 70
      ? 'bg-emerald-500'
      : score >= 45
        ? 'bg-blue-500'
        : score >= 25
          ? 'bg-amber-500'
          : 'bg-red-500';
  const textColor =
    score >= 70
      ? 'text-emerald-600 dark:text-emerald-400'
      : score >= 45
        ? 'text-blue-600 dark:text-blue-400'
        : score >= 25
          ? 'text-amber-600 dark:text-amber-400'
          : 'text-red-600 dark:text-red-400';
  return (
    <div className="flex items-center gap-3">
      <span className="w-24 text-[11px] text-muted-foreground shrink-0">{label}</span>
      <div className="flex-1 h-3 bg-muted/40 rounded-full overflow-hidden">
        <motion.div
          className={cn('h-full rounded-full', color)}
          initial={{ width: 0 }}
          animate={{ width: `${score}%` }}
          transition={{ duration: 0.6, delay, ease: [0.16, 1, 0.3, 1] }}
        />
      </div>
      <span className={cn('w-8 text-right text-[11px] font-bold tabular-nums', textColor)}>
        {score}
      </span>
    </div>
  );
}

// ─── Day-of-Week Chart ──────────────────────────────────────────────────────

function DayOfWeekChart({ analysis }: { analysis: EventAnalysis }) {
  const { registrationPatterns } = analysis;
  const max = Math.max(...registrationPatterns.dayOfWeek.map((d) => d.count), 1);

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {registrationPatterns.dayOfWeek.map((d, i) => {
        const intensity = d.count / max;
        return (
          <div key={d.day} className="text-center space-y-1">
            <span className="text-[10px] font-medium text-muted-foreground">{d.shortDay}</span>
            <motion.div
              className={cn(
                'h-10 rounded-md border border-border/30 flex items-center justify-center',
                intensity > 0.7
                  ? 'bg-primary/20'
                  : intensity > 0.3
                    ? 'bg-primary/10'
                    : intensity > 0
                      ? 'bg-primary/[0.04]'
                      : 'bg-muted/20'
              )}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 + 0.3 }}
            >
              {d.count > 0 && (
                <span className="text-[10px] font-bold tabular-nums text-foreground">
                  {d.count}
                </span>
              )}
            </motion.div>
            {d.count > 0 && (
              <span className="text-[9px] tabular-nums text-muted-foreground">{d.pctOfTotal}%</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Funnel Visualization ───────────────────────────────────────────────────

function FunnelChart({ analysis }: { analysis: EventAnalysis }) {
  const { funnel } = analysis;
  if (funnel.invitationsSent === 0) return null;

  const stages = [
    { label: 'Sent', value: funnel.invitationsSent, color: 'bg-sky-500' },
    { label: 'Opened', value: funnel.opened, color: 'bg-violet-500' },
    { label: 'Accepted', value: funnel.accepted, color: 'bg-emerald-500' },
    { label: 'Declined', value: funnel.declined, color: 'bg-red-400' },
    { label: 'Maybe', value: funnel.maybe, color: 'bg-amber-500' },
  ].filter((s) => s.value > 0 || s.label === 'Sent');

  const max = Math.max(...stages.map((s) => s.value), 1);

  return (
    <div className="space-y-2">
      {stages.map((stage, i) => (
        <div key={stage.label} className="flex items-center gap-2.5">
          <span className="w-16 text-[11px] text-muted-foreground shrink-0">{stage.label}</span>
          <div className="flex-1 h-5 bg-muted/30 rounded-sm overflow-hidden relative">
            <motion.div
              className={cn('absolute inset-y-0 left-0 rounded-sm', stage.color, 'opacity-30')}
              initial={{ width: 0 }}
              animate={{ width: `${(stage.value / max) * 100}%` }}
              transition={{ duration: 0.5, delay: i * 0.1 + 0.3 }}
            />
            <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-semibold text-foreground tabular-nums">
              {stage.value}
            </span>
          </div>
          <span className="w-10 text-right text-[10px] tabular-nums text-muted-foreground">
            {funnel.invitationsSent > 0
              ? `${Math.round((stage.value / funnel.invitationsSent) * 100)}%`
              : '—'}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Ticket Tier Breakdown ──────────────────────────────────────────────────

function TicketTierChart({ analysis }: { analysis: EventAnalysis }) {
  const { ticketAnalysis } = analysis;
  if (ticketAnalysis.tiers.length === 0) return null;

  const totalSold = ticketAnalysis.tiers.reduce((s, t) => s + t.sold, 0) || 1;

  return (
    <div className="space-y-1.5">
      {ticketAnalysis.tiers.map((tier) => (
        <div key={tier.name} className="flex items-center gap-2.5 text-[12px]">
          <span className="w-24 shrink-0 text-muted-foreground truncate">{tier.name}</span>
          <div className="flex-1 h-3.5 bg-muted/30 rounded-sm overflow-hidden">
            <motion.div
              className="h-full bg-primary/20 rounded-sm"
              initial={{ width: 0 }}
              animate={{ width: `${tier.pctOfSales}%` }}
              transition={{ duration: 0.5, delay: 0.3 }}
            />
          </div>
          <span className="w-8 text-right tabular-nums text-muted-foreground">{tier.sold}</span>
          <span className="w-14 text-right tabular-nums font-medium text-foreground">
            {formatCurrency(tier.revenue)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ─── Benchmark Row ──────────────────────────────────────────────────────────

function BenchmarkRow({ benchmark }: { benchmark: EventAnalysis['benchmarks'][0] }) {
  const verdictColor =
    benchmark.verdict === 'above'
      ? 'text-emerald-600 dark:text-emerald-400'
      : benchmark.verdict === 'below'
        ? 'text-red-600 dark:text-red-400'
        : 'text-blue-600 dark:text-blue-400';
  const verdictLabel =
    benchmark.verdict === 'above' ? 'Above' : benchmark.verdict === 'below' ? 'Below' : 'At par';
  const deltaSign = benchmark.delta > 0 ? '+' : '';

  return (
    <div className="rounded-md bg-muted/20 px-3.5 py-2.5 space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[12px] font-semibold text-foreground">{benchmark.metric}</span>
        <span className={cn('text-[10px] font-bold uppercase tracking-wider', verdictColor)}>
          {verdictLabel}
        </span>
      </div>
      <div className="flex items-center gap-4 text-[11px]">
        <span className="text-foreground font-semibold tabular-nums">Yours: {benchmark.yours}</span>
        <span className="text-muted-foreground tabular-nums">Industry: {benchmark.industry}</span>
        {benchmark.delta !== 0 && (
          <span className={cn('tabular-nums font-medium', verdictColor)}>
            {deltaSign}
            {benchmark.delta}%
          </span>
        )}
      </div>
      <p className="text-[11px] text-muted-foreground leading-relaxed">{benchmark.insight}</p>
    </div>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function EventAIPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const reportRef = useRef<HTMLDivElement>(null);

  const { sendAndOpen } = useStreamPanel();
  const { data: event, isLoading, isError } = useEventQuery(id);
  const { data: stats } = useEventStatsQuery(id);
  const { data: attendeesRaw = [] } = useEventAttendeesQuery(id, { limit: 500 });
  const { data: ticketsRaw = [] } = useEventTicketsQuery(id);
  const { data: invitationsRaw = [] } = useInvitationListQuery(id, { limit: 500 });
  const analyzedAt = useRef<Date | null>(null);

  const dataReady = !!event && !!stats;
  const [phase, setPhase] = useState<'loading' | 'analyzing' | 'ready'>('loading');

  useEffect(() => {
    if (!dataReady) return;
    setPhase('analyzing');
    const t = setTimeout(() => {
      setPhase('ready');
      analyzedAt.current = new Date();
    }, 350);
    return () => clearTimeout(t);
  }, [dataReady]);

  const normalizedAttendees: AttendeeInput[] = useMemo(
    () =>
      attendeesRaw.map((a: EventAttendee) => ({
        id: a.id,
        firstName: a.firstName,
        lastName: a.lastName,
        email: a.email,
        status: a.status as AttendeeInput['status'],
        registrationDate: a.registrationDate,
        checkInDate: a.checkInDate ?? null,
        ticketPrice: 0, // will be enriched from stats
        contactId: a.contactId ?? null,
      })),
    [attendeesRaw]
  );

  const normalizedInvitations: InvitationInput[] = useMemo(
    () =>
      invitationsRaw.map((i: EventInvitation) => ({
        id: i.id,
        email: i.email,
        status: i.status as InvitationInput['status'],
        sentAt: i.sentAt ?? null,
        respondedAt: i.respondedAt ?? null,
      })),
    [invitationsRaw]
  );

  const normalizedTickets: TicketTierInput[] = useMemo(
    () =>
      ticketsRaw.map((t: EventTicket) => ({
        name: t.name,
        price: Number(t.price) || 0,
        capacity: t.capacity ?? null,
        soldCount: t.soldCount ?? 0,
        isActive: t.isActive,
      })),
    [ticketsRaw]
  );

  const analysis = useMemo(() => {
    if (!event || !stats) return null;
    return analyzeEvent(
      {
        name: event.name,
        status: event.status as any,
        type: (event.type ?? 'other') as any,
        capacity: event.capacity ?? stats.capacity ?? null,
        startDate: event.startDate ?? null,
        endDate: event.endDate ?? null,
        createdAt: event.createdAt,
        ticketRevenue: stats.ticketRevenue ?? 0,
        ticketsSold: stats.soldCount ?? 0,
        totalTicketCapacity: event.capacity ?? 0,
        description: event.description,
      },
      normalizedAttendees,
      normalizedInvitations,
      normalizedTickets
    );
  }, [event, stats, normalizedAttendees, normalizedInvitations, normalizedTickets]);

  const sparklineData = useMemo(
    () =>
      analysis ? computeSparklineData(normalizedAttendees, analysis.timeline.daysSinceCreated) : [],
    [normalizedAttendees, analysis]
  );

  const handleDownload = useCallback(() => {
    if (!reportRef.current || !event) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const styles = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
      .map((el) => el.outerHTML)
      .join('');
    printWindow.document.write(
      `<!DOCTYPE html><html><head><title>${event.name} — Intelligence Report</title>${styles}</head><body class="bg-white dark:bg-black">${reportRef.current.innerHTML}</body></html>`
    );
    printWindow.document.close();
    setTimeout(() => printWindow.print(), 500);
  }, [event]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin h-6 w-6 rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (isError || !event) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">Event not found</p>
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          Go back
        </Button>
      </div>
    );
  }

  if (phase !== 'ready' || !analysis) {
    return <AnalyzingState name={event.name} />;
  }

  const {
    seed,
    sentiment,
    timeline,
    registration,
    funnel,
    attendees,
    revenue,
    momentum,
    risks,
    opportunities,
    scenarios,
    healthScore,
    registrationPatterns,
    ticketAnalysis,
    benchmarks,
  } = analysis;
  const sm = SENTIMENT_FULL[sentiment];

  return (
    <ReportShell>
      <div id="event-report" ref={reportRef} className="mx-auto max-w-3xl pb-20">
        <motion.div className="space-y-8" variants={stagger} initial="hidden" animate="visible">
          {/* ═══ HERO ═══ */}
          <motion.div variants={fadeUp}>
            <EventReportHero
              eventName={event.name}
              eventType={event.type}
              startDate={event.startDate}
              endDate={event.endDate}
              venueName={event.venueName}
              isVirtual={event.isVirtual}
              attendeeCount={attendees.total}
              invitationCount={funnel.invitationsSent}
              daysUntilEvent={timeline.daysUntilEvent}
              healthScore={healthScore.overall}
              onBack={() => router.push(`/dashboard/events/${id}`)}
              onDownload={handleDownload}
            />
          </motion.div>

          {/* ═══ EXECUTIVE SUMMARY ═══ */}
          <motion.div variants={fadeUp} className="space-y-4">
            <div className={cn('rounded-lg px-4 py-3.5 space-y-2', sm.bg)}>
              <div className="flex items-center gap-2">
                <span className={cn('h-2 w-2 rounded-full', sm.dot)} />
                <span className={cn('text-[12px] font-bold uppercase tracking-wider', sm.color)}>
                  {sm.label}
                </span>
                <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                  Health: {healthScore.overall}/100
                </span>
              </div>
              <div className="text-[13px] leading-relaxed text-foreground/80">
                <SummaryNarrative event={event} analysis={analysis} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/40 rounded-lg overflow-hidden">
              {[
                { label: 'Registered', value: attendees.total.toString() },
                { label: 'Capacity', value: event.capacity ? event.capacity.toString() : '—' },
                {
                  label: 'Revenue',
                  value: revenue.totalRevenue > 0 ? formatCurrency(revenue.totalRevenue) : '—',
                },
                { label: 'Invitations', value: funnel.invitationsSent.toString() },
              ].map((v) => (
                <div key={v.label} className="bg-card px-3.5 py-2.5">
                  <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                    {v.label}
                  </p>
                  <p className="text-[17px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                    {v.value}
                  </p>
                </div>
              ))}
            </div>

            {event.capacity && event.capacity > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold tabular-nums text-foreground">
                    {registration.fillRate.toFixed(1)}% filled
                  </span>
                  {event.capacity - attendees.total > 0 && (
                    <span className="text-muted-foreground tabular-nums">
                      {event.capacity - attendees.total} spots remaining
                    </span>
                  )}
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-muted overflow-hidden">
                  <motion.div
                    className={cn(
                      'absolute inset-y-0 left-0 rounded-full',
                      registration.fillRate >= 90
                        ? 'bg-emerald-500'
                        : registration.fillRate >= 60
                          ? 'bg-blue-500'
                          : 'bg-amber-500'
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, registration.fillRate)}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                  />
                </div>
                {timeline.timePct > 0 && (
                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-6 rounded-full bg-muted-foreground/30" />
                      Time: <N>{timeline.timePct.toFixed(0)}%</N>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1.5 w-6 rounded-full',
                          registration.fillRate >= 60 ? 'bg-blue-500/50' : 'bg-amber-500/50'
                        )}
                      />
                      Filled: <N>{registration.fillRate.toFixed(1)}%</N>
                    </span>
                    {registration.fillRate > 0 && timeline.timePct > 0 && (
                      <span
                        className={cn(
                          'ml-auto font-medium',
                          registration.fillRate / timeline.timePct >= 0.9
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        )}
                      >
                        {registration.fillRate / timeline.timePct >= 1
                          ? 'Ahead of pace'
                          : registration.fillRate / timeline.timePct >= 0.9
                            ? 'On pace'
                            : 'Behind pace'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>

          {/* ═══ EVENT HEALTH SCORE ═══ */}
          <motion.div variants={fadeUp} className="space-y-3">
            <SectionHeader
              icon={Gauge}
              label="Event Health Score"
              badge={
                <span
                  className={cn(
                    'ml-auto text-[12px] font-bold tabular-nums',
                    healthScore.overall >= 70
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : healthScore.overall >= 45
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-amber-600 dark:text-amber-400'
                  )}
                >
                  {healthScore.overall}/100
                </span>
              }
            />
            <div className="text-[13px] text-muted-foreground leading-relaxed pl-0.5">
              <HealthScoreNarrative analysis={analysis} />
            </div>
            <div className="space-y-2 pt-1">
              <HealthBar label="Fill Rate" score={healthScore.components.fillRate} delay={0.2} />
              <HealthBar label="Outreach" score={healthScore.components.outreach} delay={0.3} />
              <HealthBar label="Engagement" score={healthScore.components.engagement} delay={0.4} />
              <HealthBar label="Logistics" score={healthScore.components.logistics} delay={0.5} />
              <HealthBar label="Momentum" score={healthScore.components.momentum} delay={0.6} />
            </div>
          </motion.div>

          {/* ═══ REGISTRATION ACTIVITY ═══ */}
          {sparklineData.length >= 3 && sparklineData.some((d) => d.count > 0) && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={TrendingUp}
                  label="Registration Activity"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      Last {sparklineData.length} days
                    </span>
                  }
                />
                <RegistrationSparkline data={sparklineData} />
                <SparklineNarrative analysis={analysis} />
              </motion.div>
            </>
          )}

          {/* ═══ REGISTRATION PATTERNS ═══ */}
          {attendees.total > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Calendar}
                  label="Registration Patterns"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Peak: {registrationPatterns.peakDay}s · Streak:{' '}
                      {registrationPatterns.streakDays}d
                    </span>
                  }
                />
                <DayOfWeekChart analysis={analysis} />
                <RegistrationPatternsNarrative analysis={analysis} />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    {
                      label: 'Avg Between',
                      value:
                        registrationPatterns.avgTimeBetweenRegistrations !== null
                          ? `${registrationPatterns.avgTimeBetweenRegistrations}d`
                          : '—',
                    },
                    { label: 'Best Streak', value: `${registrationPatterns.streakDays}d` },
                    { label: 'Active Days', value: `${registrationPatterns.activeDaysPct}%` },
                    { label: 'Weekly Rate', value: `${registration.weeklyVelocity.toFixed(1)}/wk` },
                  ].map((v) => (
                    <div key={v.label} className="bg-muted/20 px-3 py-2">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {v.label}
                      </p>
                      <p className="text-[14px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                        {v.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ INVITATION FUNNEL ═══ */}
          {funnel.invitationsSent > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Mail}
                  label="Invitation Funnel"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {funnel.invitationsSent} sent · {funnel.acceptRate}% accepted
                    </span>
                  }
                />
                <FunnelChart analysis={analysis} />
                <FunnelNarrative analysis={analysis} />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Open Rate', value: `${funnel.openRate}%` },
                    { label: 'Accept Rate', value: `${funnel.acceptRate}%` },
                    { label: 'Response Rate', value: `${funnel.responseRate}%` },
                    { label: 'Pending', value: funnel.pending.toString() },
                  ].map((v) => (
                    <div key={v.label} className="bg-muted/20 px-3 py-2">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {v.label}
                      </p>
                      <p className="text-[14px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                        {v.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ TICKET INTELLIGENCE ═══ */}
          {ticketAnalysis.tiers.length > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Ticket}
                  label="Ticket Intelligence"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Avg: {formatCurrency(ticketAnalysis.avgPrice)} · Sweet spot:{' '}
                      {formatCurrency(ticketAnalysis.sweetSpot)}
                    </span>
                  }
                />
                <TicketNarrative analysis={analysis} />
                <TicketTierChart analysis={analysis} />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Avg Price', value: formatCurrency(ticketAnalysis.avgPrice) },
                    { label: 'Median', value: formatCurrency(ticketAnalysis.medianPrice) },
                    { label: 'Sweet Spot', value: formatCurrency(ticketAnalysis.sweetSpot) },
                    { label: 'Top Seller', value: ticketAnalysis.bestSeller ?? '—' },
                  ].map((v) => (
                    <div key={v.label} className="bg-muted/20 px-3 py-2">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {v.label}
                      </p>
                      <p className="text-[14px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                        {v.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ ATTENDEE INTELLIGENCE ═══ */}
          {attendees.total > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={UserCheck}
                  label="Attendee Intelligence"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {attendees.total} {pick(seed, V.attendees)} · {attendees.uniqueContacts} known
                      contacts
                    </span>
                  }
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Registered', value: attendees.total.toString() },
                    { label: 'Checked In', value: attendees.checkedIn.toString() },
                    { label: 'No Shows', value: attendees.noShow.toString() },
                    { label: 'Cancelled', value: attendees.cancelled.toString() },
                  ].map((v) => (
                    <div key={v.label} className="bg-muted/20 px-3 py-2">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {v.label}
                      </p>
                      <p className="text-[14px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                        {v.value}
                      </p>
                    </div>
                  ))}
                </div>
                {event.status === 'completed' && (
                  <div className="rounded-lg bg-muted/30 px-4 py-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">Check-in rate</span>
                      <span
                        className={cn(
                          'font-semibold',
                          attendees.checkInRate >= 70
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : attendees.checkInRate >= 50
                              ? 'text-blue-600 dark:text-blue-400'
                              : 'text-amber-600 dark:text-amber-400'
                        )}
                      >
                        {attendees.checkInRate}%
                      </span>
                    </div>
                    <div className="h-3 bg-muted/50 rounded-full overflow-hidden">
                      <motion.div
                        className={cn(
                          'h-full rounded-full',
                          attendees.checkInRate >= 70
                            ? 'bg-emerald-500/30'
                            : attendees.checkInRate >= 50
                              ? 'bg-blue-500/30'
                              : 'bg-amber-500/30'
                        )}
                        initial={{ width: 0 }}
                        animate={{ width: `${attendees.checkInRate}%` }}
                        transition={{ duration: 0.6, delay: 0.4 }}
                      />
                    </div>
                  </div>
                )}
                {attendees.returningDonors > 0 && attendees.total > 0 && (
                  <div className="rounded-md bg-emerald-500/[0.04] border border-emerald-500/10 px-3.5 py-2.5">
                    <p className="text-[12px] leading-relaxed text-foreground/80">
                      <N>{attendees.returningDonors}</N> attendees are known contacts in your CRM —{' '}
                      {Math.round((attendees.returningDonors / attendees.total) * 100)}% of
                      registrants. This is a stewardship opportunity.
                    </p>
                  </div>
                )}
              </motion.div>
            </>
          )}

          {/* ═══ REVENUE INTELLIGENCE ═══ */}
          {revenue.totalRevenue > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Target}
                  label="Revenue Intelligence"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {formatCurrency(revenue.totalRevenue)} earned
                    </span>
                  }
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Total Revenue', value: formatCurrency(revenue.totalRevenue) },
                    { label: 'Projected', value: formatCurrency(revenue.projectedRevenue) },
                    { label: 'Per Attendee', value: formatCurrency(attendees.revenuePerAttendee) },
                    { label: 'Per Day', value: formatCurrency(revenue.revenuePerDay) },
                  ].map((v) => (
                    <div key={v.label} className="bg-muted/20 px-3 py-2">
                      <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                        {v.label}
                      </p>
                      <p className="text-[14px] font-bold tabular-nums text-foreground leading-tight mt-0.5">
                        {v.value}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ MOMENTUM ═══ */}
          <Divider />
          <motion.div variants={fadeUp} className="space-y-3">
            <SectionHeader
              icon={Zap}
              label="Momentum"
              badge={
                <span className={cn('ml-auto text-[12px] font-bold tabular-nums', sm.color)}>
                  {momentum.score}/100
                </span>
              }
            />
            <p className="text-[13px] text-muted-foreground leading-relaxed pl-0.5">
              Overall momentum is{' '}
              <span className={cn('font-medium', sm.color)}>{momentum.label.toLowerCase()}</span>.
              {momentum.trend === 'rising' &&
                ' The trend is positive — capitalize on this window to amplify outreach.'}
              {momentum.trend === 'falling' &&
                ' The trend is declining — consider refreshing your event messaging or expanding to new audiences.'}
              {momentum.trend === 'stable' &&
                ' Holding steady — a consistent baseline to build from.'}
            </p>
            {momentum.factors.length > 0 && (
              <div className="space-y-1.5">
                {momentum.factors.map((f, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-[12px]">
                    <span
                      className={cn(
                        'h-1.5 w-1.5 rounded-full shrink-0',
                        f.impact === 'positive'
                          ? 'bg-emerald-500'
                          : f.impact === 'negative'
                            ? 'bg-red-500'
                            : 'bg-muted-foreground/40'
                      )}
                    />
                    <span className="text-muted-foreground">{f.label}</span>
                    <span className="ml-auto font-medium tabular-nums text-foreground">
                      {f.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>

          {/* ═══ RISKS ═══ */}
          {risks.length > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={ShieldAlert}
                  label="Risk Signals"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {risks.length} identified
                    </span>
                  }
                />
                <div className="space-y-2">
                  {risks.map((r, i) => (
                    <div
                      key={i}
                      className={cn(
                        'border-l-2 pl-3.5 py-1.5',
                        RISK_STYLES[r.severity] ?? 'border-l-border'
                      )}
                    >
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[12px] font-semibold text-foreground">{r.title}</span>
                        <span
                          className={cn(
                            'text-[10px] font-medium uppercase tracking-wider',
                            r.severity === 'high'
                              ? 'text-red-600 dark:text-red-400'
                              : r.severity === 'medium'
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-blue-600 dark:text-blue-400'
                          )}
                        >
                          {r.severity}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted-foreground leading-relaxed">
                        {r.detail}
                      </p>
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ OPPORTUNITIES ═══ */}
          {opportunities.length > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Lightbulb}
                  label="Opportunities"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {opportunities.length} identified
                    </span>
                  }
                />
                <div className="space-y-2">
                  {opportunities.map((o, i) => (
                    <div
                      key={i}
                      className={cn(
                        'border-l-2 pl-3.5 py-1.5',
                        OPPORTUNITY_STYLES[o.impact] ?? 'border-l-border'
                      )}
                    >
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="text-[12px] font-semibold text-foreground">{o.title}</span>
                        <span
                          className={cn(
                            'text-[10px] font-medium uppercase tracking-wider',
                            o.impact === 'high'
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : o.impact === 'medium'
                                ? 'text-blue-600 dark:text-blue-400'
                                : 'text-muted-foreground'
                          )}
                        >
                          {o.impact}
                        </span>
                      </div>
                      <p className="text-[12px] text-muted-foreground leading-relaxed">
                        {o.detail}
                      </p>
                      {o.actionLabel && (
                        <button
                          onClick={() =>
                            sendAndOpen(`${o.actionLabel} for event "${event.name}". ${o.detail}`)
                          }
                          className="mt-1 inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors print-hide"
                        >
                          {o.actionLabel}
                          <ChevronRight className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ INDUSTRY BENCHMARKS ═══ */}
          {benchmarks.length > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Scale}
                  label="Industry Benchmarks"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      vs nonprofit event averages
                    </span>
                  }
                />
                <p className="text-[12px] text-muted-foreground leading-relaxed pl-0.5">
                  Comparing this event against industry benchmarks from M+R, Blackbaud, and AFP data
                  for nonprofit events.
                </p>
                <div className="space-y-2">
                  {benchmarks.map((b, i) => (
                    <BenchmarkRow key={i} benchmark={b} />
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ FORECAST SCENARIOS ═══ */}
          {scenarios.length > 0 &&
            event.status !== 'completed' &&
            event.status !== 'draft' &&
            event.status !== 'cancelled' && (
              <>
                <Divider />
                <motion.div variants={fadeUp} className="space-y-3">
                  <SectionHeader icon={GitBranch} label="Forecast Scenarios" />
                  <div className="space-y-2">
                    {scenarios.map((sc, i) => (
                      <div key={i} className="rounded-lg border border-border/40 px-4 py-3">
                        <div className="flex items-center justify-between mb-1">
                          <span className="text-[12px] font-semibold text-foreground">
                            {sc.label}
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded',
                              sc.tag === 'likely'
                                ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400'
                                : sc.tag === 'possible'
                                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                                  : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                            )}
                          >
                            {sc.tag}
                          </span>
                        </div>
                        <p className="text-[12px] text-muted-foreground leading-relaxed">
                          {sc.description}
                        </p>
                        <div className="flex items-center gap-3 mt-2 text-[12px]">
                          <span className="font-semibold tabular-nums text-foreground">
                            {sc.projectedAttendance} attendees
                          </span>
                          {sc.projectedRevenue > 0 && (
                            <span className="text-muted-foreground tabular-nums">
                              {formatCurrency(sc.projectedRevenue)} projected
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </>
            )}

          {/* ═══ FOOTER ═══ */}
          <Divider />
          <motion.div variants={fadeUp}>
            <ReportFooter
              analyzedAt={analyzedAt.current}
              attendeeCount={attendees.total}
              invitationCount={funnel.invitationsSent}
              onAskStream={() =>
                sendAndOpen(
                  `Give me a detailed action plan for event "${event.name}" based on these insights: Health score ${healthScore.overall}/100, momentum ${momentum.score}/100, ${attendees.total} attendees, ${formatCurrency(revenue.totalRevenue)} revenue, ${risks.length} risks and ${opportunities.length} opportunities identified.`
                )
              }
            />
          </motion.div>
        </motion.div>
      </div>
    </ReportShell>
  );
}
