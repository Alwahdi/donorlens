'use client';

import { use, useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { DetailPageShell } from '@dl/ui/components';
import { DataTable, Button, Progress, type ColumnDef } from '@dl/ui/components/ui';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@dl/ui/components/ui/tabs';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@dl/ui/components/ui/alert-dialog';
import {
  Megaphone,
  DollarSign,
  Users,
  TrendingUp,
  Pencil,
  Copy,
  Trash2,
  Target,
  ArrowUpRight,
  Trophy,
  Flame,
  ArrowLeft,
  Share2,
  Check,
  ExternalLink,
  ChevronDown,
  Play,
  Pause,
  CheckCircle2,
  RotateCcw,
  Heart,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate, formatRelativeDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { ActivityTimeline, type Activity } from '@/components/timeline/activity-timeline';
import { AuditHistory } from '@/components/audit/audit-history';
import { AiInsightBanner } from '@/components/ui/ai-insight-banner';
import { EntityMetadataPanel } from '@/components/ui/entity-metadata-panel';
import { EntityRelationshipsPanel } from '@/components/ontology/entity-relationships-panel';
import { DetailInfoList, DetailInfoRow } from '@/components/ui/detail-info-list';
import { AddCampaignSheet } from '@/components/campaigns/add-campaign-sheet';
import {
  useCampaignQuery,
  useCampaignMutations,
  useConnectAccountQuery,
  type Campaign,
  type CampaignStatus,
} from '@dl/api';
import { useDonationsByCampaign, type Donation } from '@/hooks/use-donations';
import { useActionDeps } from '@/lib/actions';

// ─── Columns ──────────────────────────────────────────────────────────────────

const donorColumns: ColumnDef<Donation>[] = [
  {
    id: 'donor',
    accessorFn: (row: Donation) => row.donorName,
    header: 'Donor',
    cell: ({ row }) => {
      const d = row.original;
      return (
        <div className="flex items-center gap-3 py-0.5">
          <div
            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${d.avatarColor}`}
          >
            {d.initials}
          </div>
          <span className="text-[13px] font-semibold">{d.donorName}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    cell: ({ row }) => (
      <span className="text-[13px] font-semibold tabular-nums">
        {formatCurrency(row.original.amount)}
      </span>
    ),
  },
  {
    accessorKey: 'date',
    header: 'Date',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {formatDate(row.original.date)}
      </span>
    ),
  },
];

// ─── Status transitions ────────────────────────────────────────────────────────

const STATUS_CONFIG: Record<CampaignStatus, { label: string; dot: string; badge: string }> = {
  draft: {
    label: 'Draft',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  paused: {
    label: 'Paused',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  completed: {
    label: 'Completed',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
};

const STATUS_TRANSITIONS: Record<
  CampaignStatus,
  { status: CampaignStatus; label: string; icon: React.ElementType; confirm?: string }[]
> = {
  draft: [{ status: 'active', label: 'Launch Campaign', icon: Play }],
  active: [
    { status: 'paused', label: 'Pause Campaign', icon: Pause },
    { status: 'completed', label: 'Mark Complete', icon: CheckCircle2 },
  ],
  paused: [
    { status: 'active', label: 'Resume Campaign', icon: Play },
    { status: 'completed', label: 'Mark Complete', icon: CheckCircle2 },
  ],
  completed: [{ status: 'draft', label: 'Revert to Draft', icon: RotateCcw }],
};

// ─── Status changer dropdown ───────────────────────────────────────────────────

function StatusChanger({
  status,
  onChangeStatus,
  loading,
  stripeReady,
}: {
  status: CampaignStatus;
  onChangeStatus: (s: CampaignStatus) => void;
  loading: boolean;
  stripeReady: boolean;
}) {
  const [open, setOpen] = useState(false);
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const transitions = STATUS_TRANSITIONS[status] ?? [];

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((o) => !o)}
        disabled={loading || transitions.length === 0}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] font-medium transition-all',
          cfg.badge,
          'hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50'
        )}
      >
        <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
        {cfg.label}
        {transitions.length > 0 && (
          <ChevronDown className={cn('h-3 w-3 transition-transform', open && 'rotate-180')} />
        )}
      </button>

      {open && transitions.length > 0 && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1.5 min-w-[180px] rounded-xl border border-border bg-card shadow-lg shadow-black/10 overflow-hidden">
            {transitions.map((t) => {
              const Icon = t.icon;
              const needsStripe = t.status === 'active' && !stripeReady;
              return (
                <button
                  key={t.status}
                  disabled={needsStripe}
                  onClick={() => {
                    if (needsStripe) return;
                    if (t.confirm && !window.confirm(t.confirm)) return;
                    onChangeStatus(t.status);
                    setOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-[13px] font-medium transition-colors",
                    needsStripe
                      ? "text-muted-foreground cursor-not-allowed opacity-50"
                      : "text-foreground hover:bg-muted"
                  )}
                >
                  <Icon
                    className={cn(
                      'h-3.5 w-3.5',
                      t.status === 'active'
                        ? 'text-emerald-500'
                        : t.status === 'completed'
                          ? 'text-sky-500'
                          : t.status === 'paused'
                            ? 'text-amber-500'
                            : 'text-muted-foreground'
                    )}
                  />
                  {t.label}
                </button>
              );
            })}
            {!stripeReady && transitions.some((t) => t.status === 'active') && (
              <div className="border-t border-border px-3.5 py-2.5 text-[11px] text-muted-foreground">
                Set up Stripe in Settings to launch
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

// ─── Share button ──────────────────────────────────────────────────────────────

function ShareButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');
  const publicUrl = `${appUrl}/c/${slug}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Failed to copy');
    }
  };

  return (
    <div className="relative">
      <Button size="sm" variant="outline" onClick={() => setOpen((o) => !o)}>
        <Share2 className="mr-1.5 h-3.5 w-3.5" />
        Share
      </Button>

      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full z-20 mt-1.5 w-80 rounded-xl border border-border bg-card p-4 shadow-lg shadow-black/10">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground mb-3">
              Public campaign link
            </p>
            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 mb-3">
              <span className="flex-1 truncate text-[12px] text-foreground font-mono">
                {publicUrl}
              </span>
              <button
                onClick={copyLink}
                className="shrink-0 text-muted-foreground hover:text-foreground transition-colors"
                title="Copy link"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
            <a
              href={publicUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-border bg-muted/50 px-3 py-2 text-[12px] font-medium text-foreground hover:bg-muted transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open public page
            </a>
          </div>
        </>
      )}
    </div>
  );
}

// ─── AI insight ───────────────────────────────────────────────────────────────

function getCampaignInsight(campaign: Campaign, pct: number, avgPerDonor: number): React.ReactNode {
  const name = <span className="font-semibold text-foreground">{campaign.name}</span>;

  if (campaign.status === 'completed') {
    const over = campaign.raisedAmount - campaign.goalAmount;
    return (
      <>
        {name} has closed successfully, raising{' '}
        <span className="font-semibold text-foreground">
          {formatCurrency(campaign.raisedAmount)}
        </span>
        {over > 0 && <> — {formatCurrency(over)} above goal</>}. Consider sending a thank-you impact
        report to all {campaign.donorCount} contributors.
      </>
    );
  }
  if (campaign.status === 'paused') {
    return (
      <>
        {name} is currently paused at {pct.toFixed(0)}% of goal. Resuming outreach with a
        personalised update to existing donors could quickly recover momentum.
      </>
    );
  }
  if (campaign.status === 'draft') {
    return (
      <>
        {name} is in draft. Once launched, targeting donors with an average gift above{' '}
        <span className="font-semibold text-foreground">{formatCurrency(avgPerDonor || 500)}</span>{' '}
        will give you the best chance of hitting your goal.
      </>
    );
  }
  const remaining = campaign.goalAmount - campaign.raisedAmount;
  if (pct >= 90) {
    return (
      <>
        {name} is nearly complete at {pct.toFixed(0)}% — only{' '}
        <span className="font-semibold text-foreground">{formatCurrency(remaining)}</span>{' '}
        remaining. A final push email could close this campaign early.
      </>
    );
  }
  return (
    <>
      {name} is {pct.toFixed(0)}% to goal. Donors contribute an average of{' '}
      <span className="font-semibold text-foreground">{formatCurrency(avgPerDonor)}</span> each.{' '}
      {pct < 60
        ? 'Increase outreach cadence to close the gap before the deadline.'
        : 'Keep momentum with targeted mid-campaign asks.'}
    </>
  );
}

function getPctColor(pct: number, status: CampaignStatus): string {
  if (status === 'completed') return 'text-emerald-600 dark:text-emerald-400';
  if (pct >= 90) return 'text-emerald-600 dark:text-emerald-400';
  if (pct >= 60) return 'text-primary';
  return 'text-amber-600 dark:text-amber-400';
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function CampaignDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [donorFilter, setDonorFilter] = useState('');

  const { data: apiCampaign, isLoading, isError } = useCampaignQuery(id);
  const { update, remove, clone } = useCampaignMutations();
  const { data: campaignDonations = [], isLoading: donationsLoading } = useDonationsByCampaign(
    apiCampaign?.id
  );
  const { data: connectAccount } = useConnectAccountQuery();
  const stripeReady = !!connectAccount?.chargesEnabled;

  const actionDeps = useActionDeps({ mutations: { update, remove, clone } });
  const { sheetState } = actionDeps;

  const handleStatusChange = (status: CampaignStatus) =>
    update.mutate(
      { id, data: { status } },
      {
        onSuccess: () =>
          toast.success(
            status === 'active'
              ? 'Campaign launched!'
              : status === 'paused'
                ? 'Campaign paused'
                : status === 'completed'
                  ? 'Campaign marked complete'
                  : 'Campaign updated'
          ),
        onError: (err: Error) => toast.error(err.message || 'Failed to update campaign'),
      }
    );

  const handleDelete = () => {
    remove.mutate(id, {
      onSuccess: () => {
        toast.success('Campaign deleted');
        router.push('/dashboard/campaigns');
      },
      onError: (err: Error) => toast.error(err.message || 'Failed to delete campaign'),
    });
  };

  const handleClone = () => {
    if (!apiCampaign) return;
    clone.mutate(id, {
      onSuccess: (cloned: Campaign) => {
        toast.success(`Created "${cloned.name}" as draft`);
        router.push(`/dashboard/campaigns/${cloned.id}`);
      },
      onError: (err: Error) => toast.error(err.message || 'Failed to clone campaign'),
    });
  };

  if (isLoading) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex h-64 items-center justify-center">
          <div className="animate-spin h-6 w-6 rounded-full border-2 border-primary border-t-transparent" />
        </div>
      </DetailPageShell>
    );
  }

  if (isError || !apiCampaign) {
    return (
      <DetailPageShell maxWidth="full">
        <div className="flex h-64 flex-col items-center justify-center gap-3">
          <Megaphone className="h-8 w-8 text-muted-foreground" />
          <p className="text-sm text-muted-foreground">Campaign not found</p>
          <Button variant="outline" size="sm" onClick={() => router.push('/dashboard/campaigns')}>
            Back to campaigns
          </Button>
        </div>
      </DetailPageShell>
    );
  }

  const campaign = { ...apiCampaign, status: apiCampaign.status as CampaignStatus };

  const pct =
    campaign.goalAmount > 0
      ? Math.min((campaign.raisedAmount / campaign.goalAmount) * 100, 100)
      : 0;
  const avgPerDonor = campaign.donorCount > 0 ? campaign.raisedAmount / campaign.donorCount : 0;
  const sortedDonations = [...campaignDonations].sort((a: Donation, b: Donation) => b.amount - a.amount);
  const topDonors = sortedDonations.slice(0, 5);
  const activities: Activity[] = campaignDonations
    .map((d: Donation) => ({
      id: d.id,
      type: 'donation' as const,
      title: `${d.donorName} donated ${formatCurrency(d.amount)}`,
      amount: d.amount,
      timestamp: new Date(d.date).toISOString(),
      user: 'System',
    }))
    .sort((a: Activity, b: Activity) => b.timestamp.localeCompare(a.timestamp));

  const insightColor: 'primary' | 'amber' | 'emerald' | 'rose' =
    campaign.status === 'completed'
      ? 'emerald'
      : campaign.status === 'paused'
        ? 'amber'
        : campaign.status === 'draft'
          ? 'primary'
          : pct >= 90
            ? 'emerald'
            : pct < 50
              ? 'amber'
              : 'primary';

  const appUrl =
    process.env.NEXT_PUBLIC_APP_URL ||
    (typeof window !== 'undefined' ? window.location.origin : '');

  return (
    <DetailPageShell maxWidth="full">
      <motion.div
        className="space-y-5"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        {/* ═══ BACK NAV ═══ */}
        <motion.div variants={itemVariants}>
          <Button
            variant="ghost"
            size="sm"
            className="-ml-2 gap-1.5 text-muted-foreground hover:text-foreground"
            onClick={() => router.push('/dashboard/campaigns')}
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Campaigns
          </Button>
        </motion.div>

        {/* ═══ HERO HEADER ═══ */}
        <motion.div variants={itemVariants} className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4 min-w-0 flex-1">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary shrink-0">
              <Megaphone className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl font-semibold tracking-tight truncate">{campaign.name}</h1>
                <StatusChanger
                  status={campaign.status}
                  onChangeStatus={handleStatusChange}
                  loading={update.isPending}
                  stripeReady={stripeReady}
                />
              </div>
              <div className="flex items-center gap-3 text-[13px] text-muted-foreground">
                {campaign.type && <span>{campaign.type} Campaign</span>}
                {campaign.startDate && (
                  <span>Started {formatDate(campaign.startDate)}</span>
                )}
                {campaign.endDate && (
                  <span>Ends {formatRelativeDate(campaign.endDate)}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {campaign.status === 'active' && campaign.slug && (
              <a href={`${appUrl}/c/${campaign.slug}`} target="_blank" rel="noopener noreferrer">
                <Button size="sm" className="bg-emerald-500 hover:bg-emerald-600 text-white">
                  <Heart className="mr-1.5 h-3.5 w-3.5" />
                  Donate
                </Button>
              </a>
            )}
            {campaign.status === 'draft' && (
              <Button
                size="sm"
                onClick={() => handleStatusChange('active')}
                disabled={update.isPending || !stripeReady}
                title={!stripeReady ? 'Set up Stripe in Settings before launching' : undefined}
                className="bg-emerald-500 hover:bg-emerald-600 text-white"
              >
                <Play className="mr-1.5 h-3.5 w-3.5" />
                Launch
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => sheetState.openSheet('edit-campaign', apiCampaign)}>
              <Pencil className="mr-1.5 h-3.5 w-3.5" />
              Edit
            </Button>
            <Button size="sm" variant="outline" onClick={handleClone} disabled={clone.isPending}>
              <Copy className="mr-1.5 h-3.5 w-3.5" />
              Duplicate
            </Button>
            {campaign.slug && <ShareButton slug={campaign.slug} />}
          </div>
        </motion.div>

        {/* ═══ STRIPE SETUP BANNER ═══ */}
        {!stripeReady && (campaign.status === 'draft' || campaign.status === 'paused') && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <AlertTriangle className="h-4 w-4 text-amber-500 shrink-0" />
                <p className="text-[13px] font-medium text-amber-700 dark:text-amber-400">
                  Connect Stripe to accept donations and launch campaigns
                </p>
              </div>
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 border-amber-500/30 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10"
                onClick={() => router.push('/dashboard/settings')}
              >
                Set up Stripe
              </Button>
            </div>
          </motion.div>
        )}

        {/* ═══ LIVE BANNER ═══ */}
        {campaign.status === 'active' && campaign.slug && (
          <motion.div variants={itemVariants}>
            <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <p className="text-[13px] font-medium text-emerald-700 dark:text-emerald-400">
                  Campaign is live — donors can find and give via the public page
                </p>
              </div>
              <a
                href={`${appUrl}/c/${campaign.slug}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 text-[12px] font-medium text-emerald-600 hover:text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 transition-colors shrink-0"
              >
                View page <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </motion.div>
        )}

        {/* ═══ AI INSIGHT ═══ */}
        <motion.div variants={itemVariants}>
          <AiInsightBanner color={insightColor}>
            {getCampaignInsight(campaign, pct, avgPerDonor)}
          </AiInsightBanner>
        </motion.div>

        {/* ═══ KEY METRICS ═══ */}
        <motion.div variants={itemVariants} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {[
            {
              label: 'Total Raised',
              value: formatCurrency(campaign.raisedAmount),
              icon: <DollarSign className="h-5 w-5" />,
              accent: 'text-emerald-600 dark:text-emerald-400',
              iconBg: 'bg-emerald-500/10',
              sub: `of ${formatCurrency(campaign.goalAmount)} goal`,
            },
            {
              label: 'Donors',
              value: String(campaign.donorCount),
              icon: <Users className="h-5 w-5" />,
              accent: 'text-primary',
              iconBg: 'bg-primary/10',
              sub: 'total contributors',
            },
            {
              label: 'Avg / Donor',
              value: campaign.donorCount > 0 ? formatCurrency(avgPerDonor) : '--',
              icon: <TrendingUp className="h-5 w-5" />,
              accent: 'text-violet-600 dark:text-violet-400',
              iconBg: 'bg-violet-500/10',
              sub: 'average gift',
            },
          ].map((m) => (
            <Card key={m.label} className="border-border/60 shadow-none">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-1">
                      {m.label}
                    </p>
                    <p className={cn('text-xl font-bold tracking-tight tabular-nums', m.accent)}>
                      {m.value}
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">{m.sub}</p>
                  </div>
                  <div className={cn('flex h-9 w-9 items-center justify-center rounded-xl shrink-0', m.iconBg)}>
                    <div className={m.accent}>{m.icon}</div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </motion.div>

        {/* ═══ MAIN CONTENT: TWO-COLUMN ═══ */}
        <motion.div variants={itemVariants} className="grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* ── Left: Progress card + Tabs ── */}
          <div className="space-y-6 min-w-0">
            {/* Fundraising Progress */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-[13px] font-semibold">
                  <span>Fundraising Progress</span>
                  <span className={`text-[13px] font-bold tabular-nums ${getPctColor(pct, campaign.status)}`}>
                    {pct.toFixed(1)}%
                  </span>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0 space-y-3">
                <div className="flex items-center justify-between text-[13px]">
                  <span className="font-bold tabular-nums text-foreground">
                    {formatCurrency(campaign.raisedAmount)}
                  </span>
                  <span className="text-[12px] text-muted-foreground">
                    of {formatCurrency(campaign.goalAmount)} goal
                  </span>
                </div>
                <Progress value={pct} className="h-2.5" />
                <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
                  <span>0%</span>
                  <span className={pct >= 25 ? 'font-semibold text-foreground' : ''}>25%</span>
                  <span className={pct >= 50 ? 'font-semibold text-foreground' : ''}>50%</span>
                  <span className={pct >= 75 ? 'font-semibold text-foreground' : ''}>75%</span>
                  <span className={pct >= 100 ? 'font-semibold text-emerald-600' : ''}>Goal</span>
                </div>
                {campaign.raisedAmount < campaign.goalAmount && (
                  <p className="text-[12px] text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      {formatCurrency(campaign.goalAmount - campaign.raisedAmount)}
                    </span>{' '}
                    remaining to goal
                    {campaign.donorCount > 0 && avgPerDonor > 0 && (
                      <>
                        {' '}· approx.{' '}
                        <span className="font-semibold text-foreground">
                          {Math.ceil((campaign.goalAmount - campaign.raisedAmount) / avgPerDonor)}
                        </span>{' '}
                        more donors needed
                      </>
                    )}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* ═══ TABS ═══ */}
            <Tabs defaultValue="donors" className="space-y-4">
              <TabsList variant="pills" className="w-full justify-start">
                <TabsTrigger value="donors" variant="pills">
                  Donors
                  {campaign.donorCount > 0 && (
                    <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                      {campaign.donorCount}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="timeline" variant="pills">
                  Timeline
                  {activities.length > 0 && (
                    <span className="ml-1.5 rounded-full bg-muted px-1.5 py-0.5 text-[10px] tabular-nums">
                      {activities.length}
                    </span>
                  )}
                </TabsTrigger>
                <TabsTrigger value="history" variant="pills">
                  History
                </TabsTrigger>
              </TabsList>

              {/* Donors Tab */}
              <TabsContent value="donors" className="mt-0">
                <DataTable
                  columns={donorColumns}
                  data={sortedDonations}
                  globalFilter={donorFilter}
                  onGlobalFilterChange={setDonorFilter}
                  pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
                  loading={donationsLoading}
                  emptyState={
                    <div className="flex flex-col items-center gap-2 py-8">
                      <Users className="h-8 w-8 text-muted-foreground/30" />
                      <p className="text-[13px] text-muted-foreground">No donations yet</p>
                    </div>
                  }
                  density="normal"
                />
              </TabsContent>

              {/* Timeline Tab */}
              <TabsContent value="timeline" className="mt-0">
                <ActivityTimeline activities={activities} />
              </TabsContent>

              {/* History Tab */}
              <TabsContent value="history" className="mt-0">
                <AuditHistory resourceType="campaign" resourceId={id} />
              </TabsContent>
            </Tabs>
          </div>

          {/* ── Right: Sidebar ── */}
          <div className="space-y-5">
            {/* Campaign Info */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <Target className="h-3.5 w-3.5" />
                  Campaign Info
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <DetailInfoList>
                  {campaign.type && (
                    <DetailInfoRow label="Type">
                      <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium">
                        {campaign.type}
                      </span>
                    </DetailInfoRow>
                  )}
                  <DetailInfoRow label="Start">
                    <span className="tabular-nums text-[13px]">
                      {campaign.startDate ? formatDate(campaign.startDate) : '--'}
                    </span>
                  </DetailInfoRow>
                  {campaign.endDate && (
                    <DetailInfoRow label="End">
                      <div>
                        <span className="tabular-nums text-[13px]">
                          {formatDate(campaign.endDate)}
                        </span>
                        <span className="ml-1.5 text-[11px] text-muted-foreground">
                          ({formatRelativeDate(campaign.endDate)})
                        </span>
                      </div>
                    </DetailInfoRow>
                  )}
                  <DetailInfoRow label="Goal">
                    <span className="font-semibold tabular-nums">
                      {formatCurrency(campaign.goalAmount)}
                    </span>
                  </DetailInfoRow>
                </DetailInfoList>
                {campaign.description && (
                  <p className="mt-3 text-[12px] leading-relaxed text-muted-foreground border-t border-border/40 pt-3">
                    {campaign.description}
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Top Donors */}
            {topDonors.length > 0 && (
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Trophy className="h-3.5 w-3.5" />
                    Top Donors
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0 space-y-1">
                  {topDonors.map((d: Donation, i: number) => (
                    <div
                      key={d.id}
                      className="flex items-center gap-2.5 rounded-md px-1 py-1.5 hover:bg-muted/50 transition-colors"
                    >
                      <span
                        className={`w-4 shrink-0 text-[11px] font-bold tabular-nums ${i === 0 ? 'text-amber-500' : 'text-muted-foreground'}`}
                      >
                        {i + 1}
                      </span>
                      <div
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${d.avatarColor}`}
                      >
                        {d.initials}
                      </div>
                      <span className="flex-1 min-w-0 truncate text-[12px] text-foreground">
                        {d.donorName}
                      </span>
                      <span className="text-[12px] font-semibold tabular-nums shrink-0">
                        {formatCurrency(d.amount)}
                      </span>
                    </div>
                  ))}
                  {campaign.donorCount > 5 && (
                    <button
                      className="flex items-center gap-1 pt-1 text-[12px] text-primary hover:underline px-1"
                    >
                      View all {campaign.donorCount} donors
                      <ArrowUpRight className="h-3 w-3" />
                    </button>
                  )}
                </CardContent>
              </Card>
            )}

            {/* Velocity */}
            {campaign.status === 'active' && sortedDonations.length > 0 && (
              <Card className="border-border/70 shadow-none">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
                    <Flame className="h-3.5 w-3.5" />
                    Velocity
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-0">
                  <DetailInfoList>
                    <DetailInfoRow label="Largest">
                      <span className="font-semibold tabular-nums">
                        {formatCurrency(sortedDonations[0]?.amount ?? 0)}
                      </span>
                    </DetailInfoRow>
                    <DetailInfoRow label="Smallest">
                      <span className="tabular-nums text-muted-foreground">
                        {formatCurrency(sortedDonations[sortedDonations.length - 1]?.amount ?? 0)}
                      </span>
                    </DetailInfoRow>
                    <DetailInfoRow label="Started">
                      <span className="tabular-nums">
                        {formatRelativeDate(campaign.startDate)}
                      </span>
                    </DetailInfoRow>
                  </DetailInfoList>
                </CardContent>
              </Card>
            )}

            {/* Danger Zone */}
            <Card className="border-destructive/20 shadow-none">
              <CardContent className="pt-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-[12px] font-medium text-foreground">Delete Campaign</p>
                    <p className="text-[11px] text-muted-foreground">
                      Permanently remove this campaign
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                    onClick={() => setDeleteOpen(true)}
                  >
                    <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                    Delete
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* Metadata */}
            <EntityMetadataPanel
              entityId={campaign.id}
              entityType="Campaign"
              createdAt={campaign.createdAt}
              updatedAt={campaign.updatedAt}
              status={campaign.status}
            />

            {/* Relationships */}
            <EntityRelationshipsPanel entityType="campaign" entityId={id} />
          </div>
        </motion.div>
      </motion.div>

      {/* ═══ SHEETS & DIALOGS ═══ */}
      <AddCampaignSheet
        open={sheetState.isOpen('edit-campaign')}
        onClose={() => sheetState.closeSheet('edit-campaign')}
        campaign={sheetState.getData<Campaign>('edit-campaign') ?? apiCampaign}
      />

      <AlertDialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this campaign?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently remove <strong>{campaign.name}</strong> and all associated data.
              This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={handleDelete}
              disabled={remove.isPending}
            >
              {remove.isPending ? 'Deleting...' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </DetailPageShell>
  );
}
