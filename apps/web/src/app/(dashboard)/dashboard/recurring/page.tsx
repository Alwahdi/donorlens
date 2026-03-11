'use client';

import { useState, useMemo, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  DataTable,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  RefreshCw,
  MoreHorizontal,
  Pause,
  Play,
  Plus,
  RotateCcw,
  ExternalLink,
  CalendarClock,
  XCircle,
  AlertTriangle,
  Mail,
} from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useRecurringDonationListQuery,
  useRecurringDonationMetricsQuery,
  useRecurringDonationMutations,
  type RecurringDonation,
  type RecurringDonationStatus,
} from '@dl/api';
import { CreateRecurringDonationSheet } from '@/components/recurring/CreateRecurringDonationSheet';
import { SendSetupEmailDialog } from '@/components/recurring/SendSetupEmailDialog';

const STATUS_CONFIG: Record<
  RecurringDonationStatus,
  { label: string; dot: string; badge: string }
> = {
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
  canceled: {
    label: 'Canceled',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  past_due: {
    label: 'Past Due',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  incomplete: {
    label: 'Incomplete',
    dot: 'bg-orange-500',
    badge: 'bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20',
  },
  unpaid: {
    label: 'Unpaid',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
};

const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
  weekly: 'Weekly',
};

const DUNNING_LABELS: Record<string, { label: string; cls: string }> = {
  none: { label: 'None', cls: 'text-muted-foreground' },
  gentle_reminder: { label: 'Gentle Reminder', cls: 'text-amber-600 dark:text-amber-400' },
  urgent: { label: 'Urgent', cls: 'text-orange-600 dark:text-orange-400' },
  final_notice: { label: 'Final Notice', cls: 'text-red-600 dark:text-red-400' },
  canceled: { label: 'Canceled', cls: 'text-red-600 dark:text-red-400' },
};

const AVATAR_COLORS = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'bg-rose-500/10 text-rose-700 dark:text-rose-400',
];

function getInitials(first?: string, last?: string, email?: string): string {
  if (first || last) {
    return `${(first ?? '')[0] ?? ''}${(last ?? '')[0] ?? ''}`.toUpperCase();
  }
  return (email ?? '?')[0]!.toUpperCase();
}

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]!;
}

export default function RecurringDonationsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<RecurringDonationStatus | 'all'>('all');
  const [showCreate, setShowCreate] = useState(false);
  const [setupEmailId, setSetupEmailId] = useState<string | null>(null);
  const [setupEmailAddr, setSetupEmailAddr] = useState('');

  const { data: donations = [], isLoading } = useRecurringDonationListQuery(
    statusFilter === 'all' ? {} : { status: statusFilter }
  );
  const { data: metrics } = useRecurringDonationMetricsQuery();
  const { retryPayment, pause, resume, cancel, generatePortalLink } =
    useRecurringDonationMutations();

  const handleRetry = useCallback((id: string) => retryPayment.mutate(id), [retryPayment]);

  const handlePause = useCallback((id: string) => pause.mutate({ id }), [pause]);

  const handleResume = useCallback((id: string) => resume.mutate(id), [resume]);

  const handleCancel = useCallback((id: string) => cancel.mutate({ id }), [cancel]);

  const handlePortalLink = useCallback(
    async (id: string) => {
      const result = await generatePortalLink.mutateAsync(id);
      if (result?.token) {
        const url = `${window.location.origin}/portal/${result.token}`;
        await navigator.clipboard.writeText(url);
        toast.success('Portal link copied to clipboard');
      }
    },
    [generatePortalLink]
  );

  const columns: ColumnDef<RecurringDonation>[] = useMemo(
    () => [
      {
        id: 'donor',
        accessorFn: (row) =>
          `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() || row.email || 'Unknown',
        header: 'Donor',
        cell: ({ row }) => {
          const d = row.original;
          const fullName =
            `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || d.email || 'Unknown';
          const initials = getInitials(d.firstName, d.lastName, d.email);
          const colorCls = getAvatarColor(fullName);
          return (
            <div className="flex items-center gap-3 py-0.5">
              <div
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                  colorCls
                )}
              >
                {initials}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate text-[13px] font-semibold text-foreground">
                  {fullName}
                </span>
                {d.email && (
                  <span className="truncate text-[11px] text-muted-foreground">{d.email}</span>
                )}
              </div>
            </div>
          );
        },
      },
      {
        id: 'amount',
        accessorFn: (row) => row.amountCents,
        header: 'Amount',
        meta: { type: 'currency' as const },
        cell: ({ row }) => (
          <span className="text-[13px] font-semibold tabular-nums text-foreground">
            {formatCurrency(row.original.amountCents / 100)}
          </span>
        ),
      },
      {
        id: 'frequency',
        accessorFn: (row) => row.frequency,
        header: 'Frequency',
        cell: ({ row }) => (
          <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-400">
            <CalendarClock className="h-3 w-3" />
            {FREQUENCY_LABELS[row.original.frequency] || row.original.frequency}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: {
          type: 'enum' as const,
          filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({
            label,
            value,
          })),
        },
        cell: ({ row }) => {
          const cfg = STATUS_CONFIG[row.original.status] ?? STATUS_CONFIG.active;
          return (
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                cfg.badge
              )}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
              {cfg.label}
            </span>
          );
        },
      },
      {
        id: 'nextBilling',
        accessorFn: (row) => row.nextBillingDate,
        header: 'Next Payment',
        meta: { type: 'date' as const },
        cell: ({ row }) => (
          <span className="text-[12px] tabular-nums text-foreground">
            {row.original.nextBillingDate ? formatDate(row.original.nextBillingDate) : '—'}
          </span>
        ),
      },
      {
        id: 'periodStart',
        accessorFn: (row) => row.currentPeriodStart,
        header: 'Period Start',
        meta: { type: 'date' as const },
        cell: ({ row }) => (
          <span className="text-[12px] tabular-nums text-foreground">
            {row.original.currentPeriodStart ? formatDate(row.original.currentPeriodStart) : '—'}
          </span>
        ),
      },
      {
        id: 'dunning',
        accessorFn: (row) => row.dunningStage,
        header: 'Dunning Stage',
        cell: ({ row }) => {
          const stage = row.original.dunningStage ?? 'none';
          const cfg = DUNNING_LABELS[stage] ?? DUNNING_LABELS.none!;
          return (
            <span className={cn('text-[12px] font-medium', cfg.cls)}>
              {cfg.label}
              {row.original.retryCount > 0 && (
                <span className="ml-1 text-[10px] text-muted-foreground">
                  ({row.original.retryCount} retries)
                </span>
              )}
            </span>
          );
        },
      },
      {
        id: 'actions',
        header: '',
        cell: ({ row }) => {
          const d = row.original;
          return (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  onClick={(e) => e.stopPropagation()}
                  className="flex h-7 w-7 items-center justify-center rounded-md hover:bg-muted"
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" onClick={(e) => e.stopPropagation()}>
                {d.status === 'active' && (
                  <DropdownMenuItem onClick={() => handlePause(d.id)}>
                    <Pause className="mr-2 h-3.5 w-3.5" />
                    Pause
                  </DropdownMenuItem>
                )}
                {d.status === 'paused' && (
                  <DropdownMenuItem onClick={() => handleResume(d.id)}>
                    <Play className="mr-2 h-3.5 w-3.5" />
                    Resume
                  </DropdownMenuItem>
                )}
                {(d.status === 'past_due' || d.status === 'unpaid') && (
                  <DropdownMenuItem onClick={() => handleRetry(d.id)}>
                    <RotateCcw className="mr-2 h-3.5 w-3.5" />
                    Retry Payment
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={() => handlePortalLink(d.id)}>
                  <ExternalLink className="mr-2 h-3.5 w-3.5" />
                  Donor Portal Link
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => {
                    setSetupEmailId(d.id);
                    setSetupEmailAddr(d.donorEmail ?? d.email ?? '');
                  }}
                >
                  <Mail className="mr-2 h-3.5 w-3.5" />
                  Send Setup Email
                </DropdownMenuItem>
                {d.status !== 'canceled' && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      className="text-destructive focus:text-destructive"
                      onClick={() => handleCancel(d.id)}
                    >
                      <XCircle className="mr-2 h-3.5 w-3.5" />
                      Cancel Subscription
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          );
        },
      },
    ],
    [handlePause, handleResume, handleRetry, handleCancel, handlePortalLink]
  );

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {
      active: 0,
      paused: 0,
      canceled: 0,
      past_due: 0,
      incomplete: 0,
      unpaid: 0,
    };
    for (const d of donations) {
      counts[d.status] = (counts[d.status] ?? 0) + 1;
    }
    return counts;
  }, [donations]);

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Recurring Donations
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Manage subscriptions, track retention, and handle failed payments
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Subscription
        </Button>
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          title="Active Subscriptions"
          value={metrics?.activeCount ?? 0}
          accent="blue"
          delay={0}
        />
        <StatCard
          title="Monthly Recurring"
          value={formatCurrency((metrics?.mrr ?? 0) / 100)}
          accent="emerald"
          delay={0.05}
        />
        <StatCard title="Past Due" value={metrics?.pastDueCount ?? 0} accent="amber" delay={0.1} />
        <StatCard title="Paused" value={metrics?.pausedCount ?? 0} accent="violet" delay={0.2} />
        <StatCard
          title="Churn Rate"
          value={`${((metrics?.monthlyChurnRate ?? 0) * 100).toFixed(1)}%`}
          accent="red"
          delay={0.25}
        />
      </motion.div>

      {/* Past due alert */}
      {(metrics?.pastDueCount ?? 0) > 0 && (
        <motion.div variants={itemVariants}>
          <div className="relative overflow-hidden rounded-lg border border-red-500/[0.22] bg-red-500/[0.03] px-4 py-3">
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-red-500/[0.06] via-transparent to-transparent" />
            <div className="relative flex items-start gap-3">
              <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-red-500/10">
                <AlertTriangle className="h-3.5 w-3.5 text-red-600 dark:text-red-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-red-700 dark:text-red-400 mb-0.5">
                  Action Required
                </p>
                <p className="text-[12px] leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">
                    {metrics!.pastDueCount} subscription{metrics!.pastDueCount > 1 ? 's' : ''} past
                    due
                  </span>{' '}
                  — review and retry failed payments to reduce churn.{' '}
                  <button
                    className="inline-flex items-center gap-0.5 font-medium text-red-600 dark:text-red-400 hover:underline"
                    onClick={() => setStatusFilter('past_due')}
                  >
                    View past due
                  </button>
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Status filter chips */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setStatusFilter('all')}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
            statusFilter === 'all'
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'border-border/60 bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          All
          <span className="tabular-nums">{donations.length}</span>
        </button>
        {(
          Object.entries(STATUS_CONFIG) as [
            RecurringDonationStatus,
            (typeof STATUS_CONFIG)[RecurringDonationStatus],
          ][]
        ).map(([key, cfg]) => (
          <button
            key={key}
            onClick={() => setStatusFilter(key)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
              statusFilter === key
                ? cn(cfg.badge)
                : 'border-border/60 bg-card text-muted-foreground hover:text-foreground'
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
            {cfg.label}
            <span className="tabular-nums">{statusCounts[key] ?? 0}</span>
          </button>
        ))}
      </motion.div>

      {/* Table */}
      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={donations}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          onRowClick={(d) => router.push(`/dashboard/recurring/${d.id}`)}
          pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <EmptyState
              icon={RefreshCw}
              title="No recurring donations"
              description="When donors set up recurring gifts, they'll appear here for management and tracking"
            />
          }
          density="normal"
        />
      </motion.div>

      {showCreate && (
        <CreateRecurringDonationSheet open={showCreate} onClose={() => setShowCreate(false)} />
      )}
      {setupEmailId && (
        <SendSetupEmailDialog
          open={!!setupEmailId}
          subscriptionId={setupEmailId}
          defaultEmail={setupEmailAddr}
          onClose={() => {
            setSetupEmailId(null);
            setSetupEmailAddr('');
          }}
        />
      )}
    </motion.div>
  );
}
