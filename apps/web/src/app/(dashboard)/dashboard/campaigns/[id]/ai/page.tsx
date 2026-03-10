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
  BarChart3,
  PieChart,
  Heart,
  Gauge,
  Calendar,
  Scale,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { useCampaignQuery, useCampaignListQuery, type Campaign } from '@dl/api';
import { useDonationsByCampaign, type Donation } from '@/hooks/use-donations';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import {
  analyzeCampaign,
  computeSparklineData,
  pick,
  V,
  type CampaignAnalysis,
} from '@/lib/campaign-nlp';
import { SENTIMENT_FULL, RISK_STYLES, OPPORTUNITY_STYLES } from '@/lib/campaign-detail';
import { openPrintWindow } from '@/lib/campaign-print';
import { computeOrgBaseline } from '@/lib/campaign-org-baseline';
import {
  N,
  SectionHeader,
  Divider,
  AnalyzingState,
  stagger,
  fadeUp,
  DonationSparkline,
  SummaryNarrative,
  SparklineNarrative,
  PaceNarrative,
  DonorNarrative,
  GiftAnalysisNarrative,
  GivingPatternsNarrative,
  HealthScoreNarrative,
  ReportHero,
  ReportShell,
  ReportFooter,
} from '@/components/campaigns/ai';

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

// ─── Day-of-Week Heatmap ─────────────────────────────────────────────────────

function DayOfWeekChart({ analysis }: { analysis: CampaignAnalysis }) {
  const { givingPatterns } = analysis;
  const max = Math.max(...givingPatterns.dayOfWeek.map((d) => d.amount), 1);

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {givingPatterns.dayOfWeek.map((d, i) => {
        const intensity = d.amount / max;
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
            {d.amount > 0 && (
              <span className="text-[9px] tabular-nums text-muted-foreground">
                {formatCurrency(Math.round(d.amount))}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── Donor Lifecycle Chart ───────────────────────────────────────────────────

function LifecycleSegment({
  segment,
  total,
  color,
  delay,
}: {
  segment: {
    label: string;
    count: number;
    revenue: number;
    pctOfDonors: number;
    pctOfRevenue: number;
  };
  total: number;
  color: string;
  delay: number;
}) {
  if (segment.count === 0) return null;
  return (
    <div className="flex items-center gap-3 py-1.5">
      <div className={cn('h-2.5 w-2.5 rounded-full shrink-0', color)} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between mb-0.5">
          <span className="text-[12px] font-medium text-foreground">{segment.label}</span>
          <span className="text-[11px] font-bold tabular-nums text-foreground">
            {segment.count}
          </span>
        </div>
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span>{formatCurrency(Math.round(segment.revenue))} revenue</span>
          <span>{segment.pctOfDonors.toFixed(0)}% of donors</span>
          <span>{segment.pctOfRevenue.toFixed(0)}% of revenue</span>
        </div>
      </div>
    </div>
  );
}

// ─── Benchmark Row ───────────────────────────────────────────────────────────

function BenchmarkRow({
  benchmark,
}: {
  benchmark: {
    metric: string;
    yours: number | string;
    industry: number | string;
    delta: number;
    verdict: 'above' | 'at' | 'below';
    insight: string;
  };
}) {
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

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CampaignAIPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const reportRef = useRef<HTMLDivElement>(null);

  const { sendAndOpen } = useStreamPanel();
  const { data: campaign, isLoading, isError } = useCampaignQuery(id);
  const { data: donations, isLoading: donationsLoading } = useDonationsByCampaign(campaign?.id);
  const { data: allCampaigns = [] } = useCampaignListQuery();
  const analyzedAt = useRef<Date | null>(null);

  const dataReady = !!campaign && !donationsLoading;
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

  const normalizedDonations = useMemo(
    () =>
      (donations ?? []).map((d: Donation) => ({
        id: d.id,
        amount: Number(d.amount),
        donorName: d.donorName,
        date: d.date,
      })),
    [donations]
  );

  const analysis = useMemo(() => {
    if (!campaign) return null;
    return analyzeCampaign(
      {
        name: campaign.name,
        status: campaign.status,
        goalAmount: campaign.goalAmount,
        raisedAmount: campaign.raisedAmount,
        donorCount: campaign.donorCount,
        startDate: campaign.startDate,
        endDate: campaign.endDate,
        type: campaign.type,
        createdAt: campaign.createdAt,
      },
      normalizedDonations
    );
  }, [campaign, normalizedDonations]);

  const sparklineData = useMemo(
    () => (analysis ? computeSparklineData(normalizedDonations, analysis.timeline.daysActive) : []),
    [normalizedDonations, analysis]
  );

  const orgBaseline = useMemo(
    () => (allCampaigns.length > 1 ? computeOrgBaseline(allCampaigns, id) : null),
    [allCampaigns, id]
  );

  const handleDownload = useCallback(() => {
    if (reportRef.current && campaign) openPrintWindow(reportRef.current, campaign.name);
  }, [campaign]);

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <div className="animate-spin h-6 w-6 rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (isError || !campaign) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <p className="text-sm text-muted-foreground">Campaign not found</p>
        <Button variant="outline" size="sm" onClick={() => router.back()}>
          Go back
        </Button>
      </div>
    );
  }

  if (phase !== 'ready' || !analysis) {
    return <AnalyzingState name={campaign.name} />;
  }

  const {
    seed,
    sentiment,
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
  } = analysis;
  const sm = SENTIMENT_FULL[sentiment];

  return (
    <ReportShell>
      <div id="campaign-report" ref={reportRef} className="mx-auto max-w-3xl pb-20">
        <motion.div className="space-y-8" variants={stagger} initial="hidden" animate="visible">
          {/* ═══ HERO ═══ */}
          <motion.div variants={fadeUp}>
            <ReportHero
              campaignName={campaign.name}
              campaignType={campaign.type}
              startDate={campaign.startDate}
              endDate={campaign.endDate}
              donationCount={normalizedDonations.length}
              donorCount={donors.unique}
              daysActive={timeline.daysActive}
              healthScore={healthScore.overall}
              onBack={() => router.push(`/dashboard/campaigns/${id}`)}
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
                <SummaryNarrative campaign={campaign} analysis={analysis} />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/40 rounded-lg overflow-hidden">
              {[
                { label: 'Raised', value: formatCurrency(campaign.raisedAmount) },
                {
                  label: 'Goal',
                  value: campaign.goalAmount > 0 ? formatCurrency(campaign.goalAmount) : '—',
                },
                { label: 'Donors', value: donors.unique.toString() },
                {
                  label: 'Avg Gift',
                  value: donors.avgGift > 0 ? formatCurrency(Math.round(donors.avgGift)) : '—',
                },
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

            {campaign.goalAmount > 0 && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-semibold tabular-nums text-foreground">
                    {pct.toFixed(1)}% funded
                  </span>
                  {remaining > 0 && (
                    <span className="text-muted-foreground tabular-nums">
                      {formatCurrency(remaining)} to go
                    </span>
                  )}
                </div>
                <div className="relative h-2.5 w-full rounded-full bg-muted overflow-hidden">
                  <motion.div
                    className={cn(
                      'absolute inset-y-0 left-0 rounded-full',
                      pct >= 100 ? 'bg-emerald-500' : pct >= 60 ? 'bg-blue-500' : 'bg-amber-500'
                    )}
                    initial={{ width: 0 }}
                    animate={{ width: `${Math.min(100, pct)}%` }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1], delay: 0.3 }}
                  />
                </div>
                {timeline.timePct !== null && (
                  <div className="flex items-center gap-3 text-[11px] text-muted-foreground pt-1">
                    <span className="flex items-center gap-1.5">
                      <span className="h-1.5 w-6 rounded-full bg-muted-foreground/30" />
                      Time: <N>{timeline.timePct.toFixed(0)}%</N>
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span
                        className={cn(
                          'h-1.5 w-6 rounded-full',
                          pct >= 60 ? 'bg-blue-500/50' : 'bg-amber-500/50'
                        )}
                      />
                      Goal: <N>{pct.toFixed(1)}%</N>
                    </span>
                    {pct > 0 && timeline.timePct > 0 && (
                      <span
                        className={cn(
                          'ml-auto font-medium',
                          pct / timeline.timePct >= 0.9
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        )}
                      >
                        {pct / timeline.timePct >= 1
                          ? 'Ahead of pace'
                          : pct / timeline.timePct >= 0.9
                            ? 'On pace'
                            : 'Behind pace'}
                      </span>
                    )}
                  </div>
                )}
              </div>
            )}
          </motion.div>

          {/* ═══ CAMPAIGN HEALTH SCORE ═══ */}
          <motion.div variants={fadeUp} className="space-y-3">
            <SectionHeader
              icon={Gauge}
              label="Campaign Health Score"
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
              <HealthBar label="Pace" score={healthScore.components.pace} delay={0.2} />
              <HealthBar label="Diversity" score={healthScore.components.diversity} delay={0.3} />
              <HealthBar label="Engagement" score={healthScore.components.engagement} delay={0.4} />
              <HealthBar label="Retention" score={healthScore.components.retention} delay={0.5} />
              <HealthBar label="Growth" score={healthScore.components.growth} delay={0.6} />
            </div>
          </motion.div>

          {/* ═══ DONATION ACTIVITY ═══ */}
          {sparklineData.length >= 3 && sparklineData.some((d) => d.amount > 0) && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={TrendingUp}
                  label="Donation Activity"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      Last {sparklineData.length} days
                    </span>
                  }
                />
                <DonationSparkline data={sparklineData} />
                <SparklineNarrative data={sparklineData} analysis={analysis} />
              </motion.div>
            </>
          )}

          {/* ═══ GIVING PATTERNS ═══ */}
          {donors.unique > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Calendar}
                  label="Giving Patterns"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Peak: {givingPatterns.peakDay}s · Cadence: {givingPatterns.giftFrequency}
                    </span>
                  }
                />
                <DayOfWeekChart analysis={analysis} />
                <div className="text-[13px] leading-relaxed text-muted-foreground pl-0.5">
                  <GivingPatternsNarrative analysis={analysis} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    {
                      label: 'Avg Between',
                      value:
                        givingPatterns.avgTimeBetweenGifts !== null
                          ? `${givingPatterns.avgTimeBetweenGifts}d`
                          : '—',
                    },
                    { label: 'Best Streak', value: `${givingPatterns.streakDays}d` },
                    {
                      label: 'Longest Gap',
                      value: `${Math.round(givingPatterns.longestGapDays)}d`,
                    },
                    { label: 'Active Days', value: `${givingPatterns.activeDaysPct}%` },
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

          <Divider />

          {/* ═══ PACE ANALYSIS ═══ */}
          <motion.div variants={fadeUp} className="space-y-3">
            <SectionHeader
              icon={Target}
              label={
                campaign.status === 'completed'
                  ? 'Performance Summary'
                  : campaign.status === 'draft'
                    ? 'Projected Pace'
                    : 'Pace Intelligence'
              }
            />
            <div className="text-[13px] leading-relaxed text-muted-foreground space-y-2 pl-0.5">
              <PaceNarrative campaign={campaign} analysis={analysis} />
            </div>

            {pace.requiredDaily !== null &&
              pace.dailyVelocity > 0 &&
              campaign.status !== 'draft' &&
              campaign.status !== 'completed' && (
                <div className="rounded-lg bg-muted/30 px-4 py-3 space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">Daily velocity vs required</span>
                    <span
                      className={cn(
                        'font-semibold',
                        pace.onTrack
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-amber-600 dark:text-amber-400'
                      )}
                    >
                      {pace.onTrack
                        ? 'On track'
                        : `${(((pace.requiredDaily - pace.dailyVelocity) / pace.requiredDaily) * 100).toFixed(0)}% gap`}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {[
                      {
                        label: 'Current',
                        value: pace.dailyVelocity,
                        max: Math.max(pace.requiredDaily, pace.dailyVelocity),
                        color: pace.onTrack ? 'bg-emerald-500/30' : 'bg-amber-500/30',
                        delay: 0.6,
                      },
                      {
                        label: 'Required',
                        value: pace.requiredDaily,
                        max: Math.max(pace.requiredDaily, pace.dailyVelocity),
                        color: 'bg-foreground/10',
                        delay: 0.7,
                      },
                    ].map((bar) => (
                      <div key={bar.label} className="flex items-center gap-2">
                        <span className="w-16 text-[10px] text-muted-foreground shrink-0">
                          {bar.label}
                        </span>
                        <div className="flex-1 h-4 bg-muted/50 rounded-sm overflow-hidden relative">
                          <motion.div
                            className={cn('absolute inset-y-0 left-0 rounded-sm', bar.color)}
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(100, (bar.value / bar.max) * 100)}%` }}
                            transition={{ duration: 0.6, delay: bar.delay }}
                          />
                          <span className="absolute inset-y-0 left-1.5 flex items-center text-[10px] font-semibold text-foreground tabular-nums">
                            {formatCurrency(Math.round(bar.value))}/day
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
          </motion.div>

          {/* ═══ GIFT ANALYSIS ═══ */}
          {donors.unique > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={PieChart}
                  label="Gift Size Analysis"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      Sweet spot: {formatCurrency(giftAnalysis.sweetSpot)} · Optimal ask:{' '}
                      {formatCurrency(giftAnalysis.optimalAsk)}
                    </span>
                  }
                />
                <div className="text-[13px] leading-relaxed text-muted-foreground space-y-2 pl-0.5">
                  <GiftAnalysisNarrative analysis={analysis} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Sweet Spot', value: formatCurrency(giftAnalysis.sweetSpot) },
                    { label: 'Optimal Ask', value: formatCurrency(giftAnalysis.optimalAsk) },
                    { label: '25th %ile', value: formatCurrency(giftAnalysis.percentile25) },
                    { label: '75th %ile', value: formatCurrency(giftAnalysis.percentile75) },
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
                {donors.buckets.length > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                      Gift Distribution
                    </p>
                    {donors.buckets.map((b) => (
                      <div key={b.label} className="flex items-center gap-2.5 text-[12px]">
                        <span className="w-20 shrink-0 text-muted-foreground">{b.range}</span>
                        <div className="flex-1 h-3 bg-muted/30 rounded-sm overflow-hidden">
                          <motion.div
                            className="h-full bg-primary/20 rounded-sm"
                            initial={{ width: 0 }}
                            animate={{ width: `${b.pct}%` }}
                            transition={{ duration: 0.5, delay: 0.3 }}
                          />
                        </div>
                        <span className="w-8 text-right tabular-nums text-muted-foreground">
                          {b.count}
                        </span>
                        <span className="w-10 text-right tabular-nums font-medium text-foreground">
                          {b.pct.toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}
                {giftAnalysis.upgradePool > 0 && (
                  <div className="rounded-md bg-emerald-500/[0.04] border border-emerald-500/10 px-3.5 py-2.5">
                    <p className="text-[12px] leading-relaxed text-foreground/80">
                      <N>{giftAnalysis.upgradePool}</N> donors are giving below the 60th percentile.
                      Nudging them to the median could unlock an estimated{' '}
                      <N>{formatCurrency(giftAnalysis.upgradeRevenuePotential)}</N> in additional
                      revenue.
                    </p>
                  </div>
                )}
              </motion.div>
            </>
          )}

          {/* ═══ DONOR INTELLIGENCE ═══ */}
          {donors.unique > 0 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Users}
                  label="Donor Intelligence"
                  badge={
                    <span className="ml-auto text-[11px] tabular-nums text-muted-foreground">
                      {donors.totalGifts} gift{donors.totalGifts !== 1 ? 's' : ''} from{' '}
                      {donors.unique} donor{donors.unique !== 1 ? 's' : ''}
                    </span>
                  }
                />
                <div className="text-[13px] leading-relaxed text-muted-foreground space-y-2 pl-0.5">
                  <DonorNarrative analysis={analysis} />
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Avg Gift', value: formatCurrency(Math.round(donors.avgGift)) },
                    { label: 'Median', value: formatCurrency(Math.round(donors.medianGift)) },
                    { label: 'Largest', value: formatCurrency(donors.largest.amount) },
                    { label: 'Repeat Rate', value: `${donors.repeatPct.toFixed(0)}%` },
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
                {donors.repeatCount > 0 && donors.unique >= 3 && (
                  <div className="rounded-md bg-primary/[0.04] border border-primary/10 px-3.5 py-2.5">
                    <p className="text-[12px] leading-relaxed text-foreground/80">
                      <N>{donors.repeatCount}</N> repeat {pick(seed, V.donors)} account for{' '}
                      <N>{donors.repeatDonorRevenuePct.toFixed(0)}%</N> of total revenue, averaging{' '}
                      <N>{formatCurrency(Math.round(donors.repeaterAvg))}</N> per gift vs{' '}
                      <N>{formatCurrency(Math.round(donors.firstTimerAvg))}</N> for first-timers.
                      {donors.repeaterAvg > donors.firstTimerAvg * 1.3
                        ? ' Repeat donors give significantly more — retention should be a top priority.'
                        : ' Gift amounts are similar between first-timers and repeaters — focus on frequency over amount.'}
                    </p>
                  </div>
                )}
              </motion.div>
            </>
          )}

          {/* ═══ DONOR LIFECYCLE ═══ */}
          {donors.unique >= 2 && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={Heart}
                  label="Donor Lifecycle Segments"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      {donors.unique} donors segmented
                    </span>
                  }
                />
                <div className="space-y-0.5">
                  <LifecycleSegment
                    segment={donorLifecycle.champions}
                    total={donors.unique}
                    color="bg-emerald-500"
                    delay={0.2}
                  />
                  <LifecycleSegment
                    segment={donorLifecycle.regulars}
                    total={donors.unique}
                    color="bg-blue-500"
                    delay={0.3}
                  />
                  <LifecycleSegment
                    segment={donorLifecycle.newDonors}
                    total={donors.unique}
                    color="bg-violet-500"
                    delay={0.4}
                  />
                  <LifecycleSegment
                    segment={donorLifecycle.atRisk}
                    total={donors.unique}
                    color="bg-amber-500"
                    delay={0.5}
                  />
                  <LifecycleSegment
                    segment={donorLifecycle.oneTimers}
                    total={donors.unique}
                    color="bg-slate-400"
                    delay={0.6}
                  />
                </div>
                {donorLifecycle.atRisk.count > 0 && (
                  <div className="rounded-md bg-amber-500/[0.04] border border-amber-500/10 px-3.5 py-2.5">
                    <p className="text-[12px] leading-relaxed text-foreground/80">
                      <N>{donorLifecycle.atRisk.count}</N> donor
                      {donorLifecycle.atRisk.count !== 1 ? 's are' : ' is'} at risk of lapsing —
                      they&apos;ve given before but haven&apos;t donated in 14+ days. A targeted
                      re-engagement email could recapture{' '}
                      <N>{formatCurrency(Math.round(donorLifecycle.atRisk.revenue * 0.3))}</N> in
                      estimated repeat revenue.
                    </p>
                  </div>
                )}
                {donorLifecycle.oneTimers.count > 0 &&
                  donorLifecycle.oneTimers.count >
                    donorLifecycle.champions.count + donorLifecycle.regulars.count && (
                    <div className="rounded-md bg-primary/[0.04] border border-primary/10 px-3.5 py-2.5">
                      <p className="text-[12px] leading-relaxed text-foreground/80">
                        One-time givers make up the majority of your donor base (
                        {donorLifecycle.oneTimers.pctOfDonors.toFixed(0)}%). Converting even 20% to
                        repeat donors would add an estimated{' '}
                        <N>{formatCurrency(Math.round(donorLifecycle.oneTimers.revenue * 0.2))}</N>{' '}
                        in additional revenue.
                      </p>
                    </div>
                  )}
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
                ' The trend is positive — building on recent activity. This is the optimal window to amplify outreach.'}
              {momentum.trend === 'falling' &&
                ' The trend is declining — consider re-engagement campaigns, outreach to lapsed donors, or refreshing your messaging.'}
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
                        RISK_STYLES[r.severity]?.border ?? 'border-l-border'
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
                        OPPORTUNITY_STYLES[o.impact]?.border ?? 'border-l-border'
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
                            sendAndOpen(
                              `${o.actionLabel} for campaign "${campaign.name}". ${o.detail}`
                            )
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
                      vs nonprofit fundraising averages
                    </span>
                  }
                />
                <p className="text-[12px] text-muted-foreground leading-relaxed pl-0.5">
                  Comparing this campaign against industry benchmarks from M+R, Blackbaud, and AFP
                  Fundraising Effectiveness data. These represent typical nonprofit fundraising
                  campaign metrics.
                </p>
                <div className="space-y-2">
                  {benchmarks.map((b, i) => (
                    <BenchmarkRow key={i} benchmark={b} />
                  ))}
                </div>
              </motion.div>
            </>
          )}

          {/* ═══ SCENARIOS ═══ */}
          {scenarios.length > 0 &&
            campaign.status !== 'completed' &&
            campaign.status !== 'draft' && (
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
                            {formatCurrency(Math.round(sc.projected))}
                          </span>
                          <span className="text-muted-foreground tabular-nums">
                            {sc.vsGoalPct.toFixed(0)}% of goal
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </motion.div>
              </>
            )}

          {/* ═══ ORG COMPARISON ═══ */}
          {orgBaseline && (
            <>
              <Divider />
              <motion.div variants={fadeUp} className="space-y-3">
                <SectionHeader
                  icon={BarChart3}
                  label="Org Comparison"
                  badge={
                    <span className="ml-auto text-[11px] text-muted-foreground">
                      vs {orgBaseline.campaignCount} other campaign
                      {orgBaseline.campaignCount !== 1 ? 's' : ''}
                    </span>
                  }
                />
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-border/30 rounded-lg overflow-hidden">
                  {[
                    { label: 'Rank', value: `#${orgBaseline.rank}` },
                    {
                      label: 'Org Avg Raised',
                      value: formatCurrency(Math.round(orgBaseline.avgRaised)),
                    },
                    {
                      label: 'Org Avg Donors',
                      value: Math.round(orgBaseline.avgDonors).toString(),
                    },
                    { label: 'Org Avg Goal %', value: `${orgBaseline.avgGoalPct.toFixed(0)}%` },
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
                <p className="text-[12px] text-muted-foreground leading-relaxed pl-0.5">
                  This campaign ranks <N>#{orgBaseline.rank}</N> by total raised across your
                  organization.
                  {campaign.raisedAmount > orgBaseline.avgRaised ? (
                    <>
                      {' '}
                      It&apos;s performing{' '}
                      <N>
                        {((campaign.raisedAmount / orgBaseline.avgRaised - 1) * 100).toFixed(0)}%
                      </N>{' '}
                      above the org average — a strong performer in your portfolio.
                    </>
                  ) : campaign.raisedAmount > 0 ? (
                    <>
                      {' '}
                      It&apos;s at{' '}
                      <N>
                        {((campaign.raisedAmount / orgBaseline.avgRaised) * 100).toFixed(0)}%
                      </N>{' '}
                      of the org average. Outreach and visibility improvements could close this gap.
                    </>
                  ) : null}
                </p>
              </motion.div>
            </>
          )}

          {/* ═══ FOOTER ═══ */}
          <Divider />
          <motion.div variants={fadeUp}>
            <ReportFooter
              analyzedAt={analyzedAt.current}
              donationCount={normalizedDonations.length}
              onAskStream={() =>
                sendAndOpen(
                  `Give me a detailed action plan for campaign "${campaign.name}" based on these insights: Health score ${healthScore.overall}/100, momentum ${momentum.score}/100, ${donors.unique} donors, ${formatCurrency(campaign.raisedAmount)} raised of ${formatCurrency(campaign.goalAmount)} goal, ${risks.length} risks and ${opportunities.length} opportunities identified.`
                )
              }
            />
          </motion.div>
        </motion.div>
      </div>
    </ReportShell>
  );
}
