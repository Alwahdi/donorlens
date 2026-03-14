'use client';

import { use, useMemo, useRef, useCallback } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { DetailPageShell } from '@dl/ui/components';
import { Button } from '@dl/ui/components/ui/button';
import {
  ArrowLeft,
  Download,
  Printer,
  Sparkles,
  TrendingUp,
  TrendingDown,
  Activity,
  AlertCircle,
  Shield,
  Target,
  ChevronRight,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useDonorQuery } from '@dl/api';
import { useDonationsByContact, type Donation } from '@/hooks/use-donations';
import {
  analyzeDonor,
  TIER_CONFIG,
  type DonorAnalysis,
  type DonorDonationInput,
  type DonorReportSection,
} from '@/lib/donor-nlp';
import { EngagementGauge } from '@/components/donors/detail';

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtDays(days: number): string {
  if (days < 1) return 'today';
  if (days === 1) return '1 day';
  if (days < 7) return `${Math.round(days)} days`;
  if (days < 30) return `${Math.round(days / 7)} weeks`;
  if (days < 365) return `${Math.round(days / 30)} months`;
  return `${(days / 365).toFixed(1)} years`;
}

function N({ children }: { children: React.ReactNode }) {
  return <span className="font-semibold text-foreground">{children}</span>;
}

const SENTIMENT_BORDER: Record<string, string> = {
  positive: 'border-l-emerald-500',
  neutral: 'border-l-blue-500',
  warning: 'border-l-amber-500',
  critical: 'border-l-red-500',
};

const TRAJECTORY_CONFIG: Record<string, { icon: typeof TrendingUp; color: string; label: string }> =
  {
    accelerating: {
      icon: TrendingUp,
      color: 'text-emerald-600 dark:text-emerald-400',
      label: 'Accelerating',
    },
    stable: { icon: Activity, color: 'text-blue-600 dark:text-blue-400', label: 'Stable' },
    decelerating: {
      icon: TrendingDown,
      color: 'text-red-600 dark:text-red-400',
      label: 'Decelerating',
    },
    irregular: { icon: Activity, color: 'text-amber-600 dark:text-amber-400', label: 'Irregular' },
  };

// ─── Page ────────────────────────────────────────────────────────────────────

export default function DonorReportPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const reportRef = useRef<HTMLDivElement>(null);
  const { data: donor, isLoading, error } = useDonorQuery(id);
  const { data: donations = [] } = useDonationsByContact(id);

  const nlp = useMemo<DonorAnalysis | null>(() => {
    if (!donor) return null;
    const inputs: DonorDonationInput[] = donations.map((d: Donation) => ({
      id: d.id,
      amount: Number(d.amount ?? 0),
      date: d.date,
      campaign: d.campaign,
      status: d.status,
    }));
    return analyzeDonor(donor, inputs);
  }, [donor, donations]);

  const handlePrint = useCallback(() => {
    window.print();
  }, []);

  const handleDownloadPDF = useCallback(() => {
    window.print();
  }, []);

  if (isLoading) {
    return (
      <DetailPageShell>
        <div className="space-y-6">
          <div className="h-5 w-48 agent-shimmer rounded" />
          <div className="h-64 agent-shimmer rounded-xl" />
        </div>
      </DetailPageShell>
    );
  }

  if (error || !donor || !nlp) {
    return (
      <DetailPageShell>
        <div className="flex flex-col items-center justify-center py-24 gap-4">
          <AlertCircle className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-muted-foreground text-sm">Donor not found</p>
          <Link href="/dashboard/donors">
            <Button variant="outline" size="sm">
              <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Donors
            </Button>
          </Link>
        </div>
      </DetailPageShell>
    );
  }

  const fullName =
    `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown');
  const tierCfg = TIER_CONFIG[nlp.tier];
  const trajCfg = TRAJECTORY_CONFIG[nlp.trajectory.trend] ?? TRAJECTORY_CONFIG.stable!;
  const TrajIcon = trajCfg.icon;
  const totalGifts = Math.round(
    nlp.lifetimeValue > 0 && nlp.avgGift > 0 ? nlp.lifetimeValue / nlp.avgGift : 0
  );
  const generatedDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <DetailPageShell maxWidth="full">
      {/* ─── Toolbar (hidden in print) ─── */}
      <div className="print:hidden flex items-center justify-between mb-6">
        <Link href={`/dashboard/donors/${id}`}>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to {fullName}
          </Button>
        </Link>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handlePrint}>
            <Printer className="mr-1.5 h-3.5 w-3.5" />
            Print
          </Button>
          <Button size="sm" onClick={handleDownloadPDF}>
            <Download className="mr-1.5 h-3.5 w-3.5" />
            Download PDF
          </Button>
        </div>
      </div>

      {/* ─── Printable Report Document ─── */}
      <motion.div
        ref={reportRef}
        className="mx-auto max-w-[800px] space-y-0 print:max-w-none"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* ════════════════════════════════════════════════════════════════════
            COVER / HEADER
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="rounded-t-xl border border-border/60 bg-card px-8 py-8 print:border-0 print:px-0"
        >
          {/* Branding */}
          <div className="flex items-center gap-2 mb-6 text-xs text-muted-foreground/60 uppercase tracking-[0.08em] font-semibold">
            <Sparkles className="h-3.5 w-3.5 text-primary" />
            DonorLens AI Intelligence Report
          </div>

          {/* Donor identity */}
          <div className="flex items-start justify-between gap-6">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground">{fullName}</h1>
              <p className="text-sm text-muted-foreground mt-1">
                {donor.email}
                {donor.phone ? ` · ${donor.phone}` : ''}
              </p>
            </div>
            <div className="text-right shrink-0">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold',
                  tierCfg.badge
                )}
              >
                <span className={cn('h-2 w-2 rounded-full', tierCfg.dot)} />
                {tierCfg.label}
              </span>
              <p className="text-xs text-muted-foreground mt-2">Generated {generatedDate}</p>
            </div>
          </div>

          {/* Key metrics strip */}
          <div className="grid grid-cols-5 gap-4 mt-6 pt-6 border-t border-border/40">
            {[
              { label: 'Lifetime Value', value: formatCurrency(nlp.lifetimeValue) },
              { label: 'Total Gifts', value: totalGifts.toString() },
              { label: 'Average Gift', value: formatCurrency(Math.round(nlp.avgGift)) },
              { label: 'Engagement', value: `${nlp.engagementScore}/100` },
              {
                label: 'RFM Score',
                value: `${nlp.rfm.recency}/${nlp.rfm.frequency}/${nlp.rfm.monetary}`,
              },
            ].map((m) => (
              <div key={m.label}>
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {m.label}
                </p>
                <p className="text-base font-bold tabular-nums text-foreground mt-0.5">{m.value}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            EXECUTIVE SUMMARY
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="h-1 w-6 rounded-full bg-primary" />
            <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
              Executive Summary
            </h2>
          </div>
          <p className="text-sm leading-[1.8] text-muted-foreground">{nlp.report.summary}</p>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            ENGAGEMENT GAUGE + NARRATIVE
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
        >
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="print:hidden">
              <EngagementGauge
                score={nlp.engagementScore}
                tier={nlp.tier}
                rfmLabel={`${nlp.rfm.recency}/${nlp.rfm.frequency}/${nlp.rfm.monetary}`}
              />
            </div>
            {/* Print-only text version of gauge */}
            <div className="hidden print:block text-center px-8">
              <p className="text-[32px] font-bold tabular-nums">{nlp.engagementScore}/100</p>
              <p className="text-xs text-muted-foreground">Engagement Score</p>
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-2">
                <div className="h-1 w-6 rounded-full bg-primary" />
                <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
                  Donor Profile
                </h2>
              </div>
              <p className="text-sm leading-[1.8] text-muted-foreground">
                {nlp.tier === 'new' ? (
                  <>
                    <N>{fullName}</N> is a new prospect with no giving history. The priority is
                    building a relationship through discovery conversations. First-time donors who
                    receive personal acknowledgment within 48 hours have a <N>3x higher</N>{' '}
                    second-gift rate.
                  </>
                ) : nlp.tier === 'lapsed' ? (
                  <>
                    <N>{fullName}</N> is a lapsed donor whose last gift was{' '}
                    <N>{fmtDays(nlp.velocity.daysSinceLastGift)}</N> ago. With{' '}
                    <N>{formatCurrency(nlp.lifetimeValue)}</N> in lifetime giving, this relationship
                    represents significant recovery potential. Re-engagement campaigns targeting
                    lapsed donors with personalized impact reports recover <N>15-25%</N> of lapsed
                    givers.
                  </>
                ) : nlp.tier === 'champion' ? (
                  <>
                    <N>{fullName}</N> is a champion donor — the highest tier — with{' '}
                    <N>{formatCurrency(nlp.lifetimeValue)}</N> in lifetime value and an RFM profile
                    of{' '}
                    <N>
                      {nlp.rfm.recency}/{nlp.rfm.frequency}/{nlp.rfm.monetary}
                    </N>
                    . Champions represent the core of your fundraising base. Their engagement score
                    of <N>{nlp.engagementScore}/100</N> reflects deep commitment. Stewardship and
                    recognition are the top priorities to retain this relationship.
                  </>
                ) : (
                  <>
                    <N>{fullName}</N> has contributed <N>{formatCurrency(nlp.lifetimeValue)}</N>{' '}
                    across <N>{totalGifts}</N> gift{totalGifts !== 1 ? 's' : ''}, averaging{' '}
                    <N>{formatCurrency(Math.round(nlp.avgGift))}</N> per gift. Their engagement
                    score is <N>{nlp.engagementScore}/100</N> with an RFM profile of{' '}
                    <N>
                      {nlp.rfm.recency}/{nlp.rfm.frequency}/{nlp.rfm.monetary}
                    </N>
                    .{' '}
                    {nlp.velocity.avgDaysBetweenGifts > 0 ? (
                      <>
                        They typically give every <N>~{nlp.velocity.avgDaysBetweenGifts} days</N>
                        {nlp.velocity.isOverdue
                          ? ' and are currently past their usual cadence'
                          : ''}
                        .
                      </>
                    ) : null}
                  </>
                )}
              </p>
            </div>
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            RFM ANALYSIS
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="h-1 w-6 rounded-full bg-primary" />
            <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
              RFM Analysis
            </h2>
          </div>

          <p className="text-sm leading-[1.8] text-muted-foreground mb-5">
            The RFM model scores donors on three dimensions — <N>Recency</N> (how recently they
            gave), <N>Frequency</N> (how often), and <N>Monetary</N> (how much). Each dimension
            scores 1-5. {fullName}'s composite score of <N>{nlp.rfm.composite}/100</N> places them
            in the <N>{nlp.tierLabel}</N> tier.
          </p>

          <div className="grid grid-cols-3 gap-6">
            {[
              {
                label: 'Recency',
                score: nlp.rfm.recency,
                narrative:
                  nlp.rfm.recency >= 4
                    ? `Recent giver — last gift was ${donor.lastGiftDate ? fmtDays((Date.now() - new Date(donor.lastGiftDate).getTime()) / 86400000) + ' ago' : 'recent'}. Strong signal of active engagement.`
                    : nlp.rfm.recency >= 2
                      ? `Moderately recent — some time since last gift. Monitor for potential disengagement.`
                      : `Low recency — extended period since last gift. This donor may be at risk of lapsing.`,
              },
              {
                label: 'Frequency',
                score: nlp.rfm.frequency,
                narrative:
                  nlp.rfm.frequency >= 4
                    ? `High-frequency giver with ${totalGifts}+ gifts on record. This consistent pattern indicates deep commitment.`
                    : nlp.rfm.frequency >= 2
                      ? `Moderate giving frequency. Building on this pattern with timely asks can drive growth.`
                      : `Low frequency — ${totalGifts <= 1 ? 'only one gift recorded' : 'few gifts on record'}. Focus on conversion to repeat giving.`,
              },
              {
                label: 'Monetary',
                score: nlp.rfm.monetary,
                narrative:
                  nlp.rfm.monetary >= 4
                    ? `High-value donor at ${formatCurrency(nlp.lifetimeValue)} lifetime. This giving level warrants major-donor cultivation strategies.`
                    : nlp.rfm.monetary >= 2
                      ? `Moderate giving at ${formatCurrency(nlp.lifetimeValue)} lifetime. Trajectory data can indicate whether an upgrade ask is appropriate.`
                      : `Early-stage giving at ${formatCurrency(nlp.lifetimeValue)}. Focus on building the relationship before escalating asks.`,
              },
            ].map((dim) => (
              <div key={dim.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-foreground">{dim.label}</span>
                  <span className="text-sm font-bold tabular-nums text-foreground">
                    {dim.score}/5
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden mb-3">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${(dim.score / 5) * 100}%` }}
                  />
                </div>
                <p className="text-xs leading-relaxed text-muted-foreground">{dim.narrative}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            DETAILED ANALYSIS SECTIONS
            ════════════════════════════════════════════════════════════════════ */}
        {nlp.report.sections.map((section: DonorReportSection, i: number) => (
          <motion.div
            key={i}
            variants={itemVariants}
            className={cn(
              'border-x border-border/60 bg-card px-8 py-6 border-l-[3px] print:border-x-0 print:border-l-[3px] print:px-4',
              SENTIMENT_BORDER[section.sentiment] ?? SENTIMENT_BORDER.neutral
            )}
          >
            <div className="flex items-center gap-2 mb-3">
              <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
                {section.label}
              </h2>
            </div>
            <p className="text-sm leading-[1.8] text-muted-foreground">{section.narrative}</p>
          </motion.div>
        ))}

        {/* ════════════════════════════════════════════════════════════════════
            TRAJECTORY DEEP DIVE
            ════════════════════════════════════════════════════════════════════ */}
        {totalGifts >= 2 && (
          <motion.div
            variants={itemVariants}
            className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-6 rounded-full bg-primary" />
              <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
                Giving Trajectory
              </h2>
            </div>

            <div className="flex items-center gap-3 mb-4">
              <TrajIcon className={cn('h-6 w-6', trajCfg.color)} />
              <span className={cn('text-lg font-bold', trajCfg.color)}>{trajCfg.label}</span>
              {nlp.trajectory.changePct !== 0 && (
                <span className="text-sm tabular-nums text-muted-foreground">
                  ({nlp.trajectory.changePct > 0 ? '+' : ''}
                  {nlp.trajectory.changePct}%)
                </span>
              )}
            </div>

            <p className="text-sm leading-[1.8] text-muted-foreground mb-4">
              {nlp.trajectory.trend === 'accelerating' ? (
                <>
                  {fullName}'s giving is on an upward trajectory. Recent gifts average{' '}
                  <N>{formatCurrency(Math.round(nlp.trajectory.recentAvg))}</N>, up{' '}
                  <N>{nlp.trajectory.changePct}%</N> from their earlier average of{' '}
                  <N>{formatCurrency(Math.round(nlp.trajectory.historicAvg))}</N>. This acceleration
                  pattern is a strong signal for an upgrade conversation — donors in this trajectory
                  phase are <N>2.5x more likely</N> to accept a higher ask amount. Recommended next
                  ask: <N>{formatCurrency(nlp.suggestedAsk)}</N>.
                </>
              ) : nlp.trajectory.trend === 'decelerating' ? (
                <>
                  {fullName}'s giving amounts are declining. Recent gifts average{' '}
                  <N>{formatCurrency(Math.round(nlp.trajectory.recentAvg))}</N>, down{' '}
                  <N>{Math.abs(nlp.trajectory.changePct)}%</N> from their earlier average of{' '}
                  <N>{formatCurrency(Math.round(nlp.trajectory.historicAvg))}</N>. This decline may
                  signal changing financial circumstances, reduced engagement, or competing
                  priorities. A personal check-in focused on impact and gratitude — not a larger ask
                  — is the recommended approach.
                </>
              ) : nlp.trajectory.trend === 'irregular' ? (
                <>
                  {fullName}'s giving amounts vary significantly between gifts, suggesting
                  event-driven or impulse giving rather than planned philanthropy. Their gifts have
                  ranged from <N>{formatCurrency(Math.round(nlp.trajectory.historicAvg))}</N> to{' '}
                  <N>{formatCurrency(Math.round(nlp.trajectory.recentAvg))}</N> in recent periods.
                  Converting irregular donors to recurring giving programs can stabilize this
                  relationship.
                </>
              ) : (
                <>
                  {fullName}'s giving amounts remain consistent, averaging{' '}
                  <N>{formatCurrency(Math.round(nlp.avgGift))}</N> per gift. This stability
                  indicates a reliable relationship. A modest upgrade ask of{' '}
                  <N>{formatCurrency(nlp.suggestedAsk)}</N> (a{' '}
                  <N>
                    {nlp.avgGift > 0
                      ? Math.round(((nlp.suggestedAsk - nlp.avgGift) / nlp.avgGift) * 100)
                      : 20}
                    %
                  </N>{' '}
                  increase) is appropriate given their stable pattern.
                </>
              )}
            </p>

            {nlp.trajectory.recentAvg > 0 && nlp.trajectory.historicAvg > 0 && (
              <div className="grid grid-cols-2 gap-4 mt-4 pt-4 border-t border-border/30">
                <div className="rounded-lg bg-muted/30 p-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Historic Average
                  </p>
                  <p className="text-lg font-bold tabular-nums text-foreground mt-0.5">
                    {formatCurrency(Math.round(nlp.trajectory.historicAvg))}
                  </p>
                  <p className="text-xs text-muted-foreground">earlier giving period</p>
                </div>
                <div className="rounded-lg bg-muted/30 p-3">
                  <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Recent Average
                  </p>
                  <p className={cn('text-lg font-bold tabular-nums mt-0.5', trajCfg.color)}>
                    {formatCurrency(Math.round(nlp.trajectory.recentAvg))}
                  </p>
                  <p className="text-xs text-muted-foreground">recent giving period</p>
                </div>
              </div>
            )}
          </motion.div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            RISK ASSESSMENT
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className={cn(
            'border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0',
            nlp.risk.level === 'high' || nlp.risk.level === 'critical' ? 'bg-red-500/[0.02]' : ''
          )}
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="h-1 w-6 rounded-full bg-primary" />
            <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
              Risk Assessment
            </h2>
          </div>

          <div className="flex items-center gap-3 mb-4">
            <Shield
              className={cn(
                'h-6 w-6',
                nlp.risk.level === 'none' || nlp.risk.level === 'low'
                  ? 'text-emerald-500'
                  : nlp.risk.level === 'medium'
                    ? 'text-amber-500'
                    : 'text-red-500'
              )}
            />
            <div>
              <span
                className={cn(
                  'text-lg font-bold capitalize',
                  nlp.risk.level === 'none' || nlp.risk.level === 'low'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : nlp.risk.level === 'medium'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-600 dark:text-red-400'
                )}
              >
                {nlp.risk.level === 'none'
                  ? 'No Risk Detected'
                  : `${nlp.risk.level.charAt(0).toUpperCase() + nlp.risk.level.slice(1)} Risk`}
              </span>
              <span className="text-sm tabular-nums text-muted-foreground ml-2">
                ({nlp.risk.score}/100)
              </span>
            </div>
          </div>

          {nlp.risk.signals.length > 0 ? (
            <>
              <p className="text-sm leading-[1.8] text-muted-foreground mb-4">
                The following risk signals have been identified for {fullName}. Each signal
                contributes to the overall risk score which determines the urgency of outreach.
              </p>
              <div className="space-y-2.5 mb-4">
                {nlp.risk.signals.map((signal, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 rounded-lg border border-border/50 p-3"
                  >
                    <AlertCircle className="h-4 w-4 text-red-500 shrink-0 mt-0.5" />
                    <p className="text-sm text-foreground">{signal}</p>
                  </div>
                ))}
              </div>
              <p className="text-sm leading-[1.8] text-muted-foreground">
                {nlp.risk.level === 'high' || nlp.risk.level === 'critical' ? (
                  <>
                    <N>Immediate action recommended.</N> Donors at this risk level have a
                    significant probability of permanently lapsing without intervention. A personal
                    touchpoint within the next 7 days can reduce lapse probability by up to 40%.
                  </>
                ) : (
                  <>
                    While these signals warrant attention, the overall risk remains manageable.
                    Proactive engagement can address these concerns before they escalate.
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="text-sm leading-[1.8] text-muted-foreground">
              No risk signals detected. {fullName}'s engagement pattern shows no signs of
              disengagement or attrition. Their giving cadence, gift amounts, and overall activity
              are within healthy ranges. Continue current stewardship practices to maintain this
              positive trajectory.
            </p>
          )}
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            RECOMMENDED ACTIONS
            ════════════════════════════════════════════════════════════════════ */}
        {nlp.nextActions.length > 0 && (
          <motion.div
            variants={itemVariants}
            className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
          >
            <div className="flex items-center gap-2 mb-4">
              <div className="h-1 w-6 rounded-full bg-primary" />
              <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
                Recommended Actions
              </h2>
            </div>

            <p className="text-sm leading-[1.8] text-muted-foreground mb-4">
              Based on {fullName}'s tier, trajectory, and risk profile, the following actions are
              recommended in priority order.
            </p>

            <div className="space-y-3">
              {nlp.nextActions.map((nba, i) => (
                <div
                  key={i}
                  className={cn(
                    'rounded-lg border p-4',
                    nba.priority === 'high'
                      ? 'border-primary/25 bg-primary/[0.02]'
                      : nba.priority === 'medium'
                        ? 'border-amber-500/20 bg-amber-500/[0.02]'
                        : 'border-border/50'
                  )}
                >
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        'mt-1 h-5 w-5 flex items-center justify-center rounded-full text-xs font-bold text-white shrink-0',
                        nba.priority === 'high'
                          ? 'bg-red-500'
                          : nba.priority === 'medium'
                            ? 'bg-amber-500'
                            : 'bg-slate-400'
                      )}
                    >
                      {i + 1}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-foreground capitalize">
                        {nba.action}
                      </p>
                      <p className="text-sm text-muted-foreground mt-0.5">{nba.reason}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-medium capitalize',
                            nba.priority === 'high'
                              ? 'bg-red-500/10 text-red-700 dark:text-red-400'
                              : nba.priority === 'medium'
                                ? 'bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {nba.priority} priority
                        </span>
                        <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground capitalize">
                          {nba.type}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {/* ════════════════════════════════════════════════════════════════════
            FINANCIAL OVERVIEW
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="border-x border-border/60 bg-card px-8 py-6 print:border-x-0 print:px-0"
        >
          <div className="flex items-center gap-2 mb-4">
            <div className="h-1 w-6 rounded-full bg-primary" />
            <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
              Financial Overview
            </h2>
          </div>

          <p className="text-sm leading-[1.8] text-muted-foreground mb-5">
            {nlp.lifetimeValue > 0 ? (
              <>
                {fullName} has contributed a total of <N>{formatCurrency(nlp.lifetimeValue)}</N>{' '}
                across <N>{totalGifts}</N> gift{totalGifts !== 1 ? 's' : ''}.
                {nlp.avgGift > 0 ? (
                  <>
                    {' '}
                    Their average gift of <N>{formatCurrency(Math.round(nlp.avgGift))}</N>{' '}
                    {nlp.trajectory.trend === 'accelerating' ? 'is trending upward, ' : ''}
                    supports a suggested next ask of <N>{formatCurrency(nlp.suggestedAsk)}</N>. This
                    ask amount is calibrated based on their giving trajectory and tier placement.
                  </>
                ) : null}
                {nlp.velocity.avgDaysBetweenGifts > 0 ? (
                  <>
                    {' '}
                    With a giving cadence of approximately every{' '}
                    <N>{nlp.velocity.avgDaysBetweenGifts}</N> days,
                    {nlp.velocity.expectedNextGiftDate && !nlp.velocity.isOverdue ? (
                      <>
                        {' '}
                        the next gift is expected around{' '}
                        <N>{formatDate(nlp.velocity.expectedNextGiftDate.toISOString())}</N>.
                      </>
                    ) : nlp.velocity.isOverdue ? (
                      <>
                        {' '}
                        they are currently <N>{fmtDays(nlp.velocity.daysSinceLastGift)}</N> past
                        their expected cadence.
                      </>
                    ) : (
                      '.'
                    )}
                  </>
                ) : null}
              </>
            ) : (
              <>
                No financial history recorded yet. Once {fullName} makes their first gift, this
                section will populate with giving patterns, trajectory analysis, and calibrated ask
                recommendations.
              </>
            )}
          </p>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Lifetime Value', value: formatCurrency(nlp.lifetimeValue) },
              { label: 'Average Gift', value: formatCurrency(Math.round(nlp.avgGift)) },
              { label: 'Suggested Ask', value: formatCurrency(nlp.suggestedAsk) },
              {
                label: 'Last Gift',
                value: donor.lastGiftDate ? formatDate(donor.lastGiftDate) : '—',
              },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-muted/30 p-3">
                <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                  {item.label}
                </p>
                <p className="text-base font-bold tabular-nums text-foreground mt-0.5">
                  {item.value}
                </p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════════
            OUTLOOK (CLOSING)
            ════════════════════════════════════════════════════════════════════ */}
        <motion.div
          variants={itemVariants}
          className="rounded-b-xl border border-border/60 bg-card px-8 py-6 print:border-0 print:px-0"
        >
          <div className="flex items-center gap-2 mb-3">
            <div className="h-1 w-6 rounded-full bg-primary" />
            <h2 className="text-sm font-bold uppercase tracking-[0.06em] text-foreground">
              Outlook
            </h2>
          </div>
          <p className="text-sm leading-[1.8] text-muted-foreground">{nlp.report.outlook}</p>

          {/* Report footer */}
          <div className="mt-6 pt-4 border-t border-border/30 flex items-center justify-between text-xs text-muted-foreground/50">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-3 w-3" />
              Generated by DonorLens AI · {generatedDate}
            </div>
            <span>Deterministic NLP Engine · No external AI calls</span>
          </div>
        </motion.div>
      </motion.div>
    </DetailPageShell>
  );
}
