'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type ActionDef,
  type BulkActionDef,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Eye,
  Receipt,
  Download,
  Trash2,
  DollarSign,
  TrendingUp,
  ArrowDownToLine,
  CreditCard,
  Building2,
  Banknote,
  FileCheck,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
  RefreshCw,
  CalendarClock,
  Ban,
} from 'lucide-react';
import { toast } from 'sonner';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';

import { containerVariants, itemVariants } from '@/lib/motion';
import { RecordDonationSheet } from '@/components/donations/record-donation-sheet';
import {
  useDonations,
  useRecurringDonations,
  useCancelRecurringDonation,
  type Donation,
} from '@/hooks/use-donations';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';

type DonationStatus = 'completed' | 'pending' | 'failed' | 'refunded';
type PaymentMethod = 'card' | 'bank' | 'cash' | 'check';

const STATUS_CONFIG: Record<
  DonationStatus,
  { label: string; dot: string; badge: string; icon: React.ElementType }
> = {
  completed: {
    label: 'Completed',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    icon: CheckCircle2,
  },
  pending: {
    label: 'Pending',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    icon: Clock,
  },
  failed: {
    label: 'Failed',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
    icon: XCircle,
  },
  refunded: {
    label: 'Refunded',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
    icon: RotateCcw,
  },
};

const PAYMENT_CONFIG: Record<
  PaymentMethod,
  { label: string; icon: React.ElementType; cls: string }
> = {
  card: { label: 'Credit Card', icon: CreditCard, cls: 'text-blue-600 dark:text-blue-400' },
  bank: { label: 'Bank Transfer', icon: Building2, cls: 'text-violet-600 dark:text-violet-400' },
  cash: { label: 'Cash', icon: Banknote, cls: 'text-emerald-600 dark:text-emerald-400' },
  check: { label: 'Check', icon: FileCheck, cls: 'text-amber-600 dark:text-amber-400' },
};

const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
};

function computeMrr(donations: Donation[]): number {
  return donations
    .filter((d) => d.isRecurring && d.status === 'completed')
    .reduce((sum, d) => {
      const amount = Number(d.amount);
      switch (d.recurringFrequency) {
        case 'monthly':
          return sum + amount;
        case 'quarterly':
          return sum + amount / 3;
        case 'annually':
          return sum + amount / 12;
        default:
          return sum + amount;
      }
    }, 0);
}

export default function DonationsPage() {
  const router = useRouter();
  const { donations, isLoading, deleteDonation } = useDonations();
  const { data: recurringDonations = [], isLoading: recurringLoading } = useRecurringDonations();
  const cancelRecurring = useCancelRecurringDonation();
  const [globalFilter, setGlobalFilter] = useState('');
  const [recurringFilter, setRecurringFilter] = useState('');
  const [recordOpen, setRecordOpen] = useState(false);
  const [tab, setTab] = useState('overview');
  const { can } = usePermissions();
  const canCreate = can(Permission.DONATION_CREATE);
  const canDelete = can(Permission.DONATION_DELETE);

  const stats = useMemo(() => {
    const completed = donations.filter((d: any) => d.status === 'completed');
    const pending = donations.filter((d: any) => d.status === 'pending');
    const totalAmount = completed.reduce((sum: number, d: any) => sum + Number(d.amount), 0);
    return {
      totalAmount,
      completedCount: completed.length,
      pendingCount: pending.length,
      pendingAmount: pending.reduce((sum: number, d: any) => sum + Number(d.amount), 0),
      avgDonation: completed.length > 0 ? totalAmount / completed.length : 0,
    };
  }, [donations]);

  const recurringStats = useMemo(() => {
    const active = recurringDonations.filter(
      (d) => d.status === 'completed' || d.status === 'pending'
    );
    const mrr = computeMrr(recurringDonations);
    const byFrequency = { monthly: 0, quarterly: 0, annually: 0 };
    for (const d of active) {
      const freq = d.recurringFrequency as keyof typeof byFrequency;
      if (freq in byFrequency) byFrequency[freq]++;
    }
    return { activeCount: active.length, mrr, arr: mrr * 12, byFrequency };
  }, [recurringDonations]);

  const methodBreakdown = useMemo(() => {
    const methods = Object.keys(PAYMENT_CONFIG) as PaymentMethod[];
    const completed = donations.filter((d: any) => d.status === 'completed');
    const total = completed.reduce((s: number, d: any) => s + Number(d.amount), 0);
    return methods
      .map((m) => {
        const items = completed.filter((d: any) => d.paymentMethod === m);
        const amount = items.reduce((s: number, d: any) => s + Number(d.amount), 0);
        return {
          method: m,
          count: items.length,
          amount,
          pct: total > 0 ? (amount / total) * 100 : 0,
        };
      })
      .sort((a, b) => b.amount - a.amount);
  }, [donations]);

  const campaignBreakdown = useMemo(() => {
    const map: Record<string, { amount: number; count: number }> = {};
    for (const d of donations.filter((d: any) => d.status === 'completed')) {
      const key = d.campaign ?? 'General';
      map[key] = map[key] ?? { amount: 0, count: 0 };
      map[key]!.amount += Number(d.amount);
      map[key]!.count += 1;
    }
    const total = Object.values(map).reduce((s, v) => s + v.amount, 0);
    return Object.entries(map)
      .map(([campaign, v]) => ({ campaign, ...v, pct: total > 0 ? (v.amount / total) * 100 : 0 }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 6);
  }, [donations]);

  const handleDelete = async (d: Donation) => {
    try {
      if (confirm(`Are you sure you want to delete the donation from ${d.donorName}?`)) {
        await deleteDonation(d.id);
      }
    } catch (error) {
      // Toast handled by hook
    }
  };

  const handleCancelRecurring = async (d: Donation) => {
    if (!d.stripeSubscriptionId) {
      toast.error('No subscription found for this donation');
      return;
    }
    if (
      confirm(
        `Cancel recurring ${FREQUENCY_LABELS[d.recurringFrequency || ''] || ''} donation of ${formatCurrency(d.amount)} from ${d.donorName}?`
      )
    ) {
      await cancelRecurring.mutateAsync(d.stripeSubscriptionId);
    }
  };

  const rowActions: ActionDef<Donation>[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: Eye,
      onAction: (d) => router.push(`/dashboard/donations/${d.id}`),
    },
    {
      id: 'receipt',
      label: 'Download Receipt',
      icon: Receipt,
      onAction: (d) => {
        d.receiptNumber
          ? toast.success(`Downloading ${d.receiptNumber}`)
          : toast.error('No receipt available');
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete',
            label: 'Delete Donation',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: handleDelete,
          },
        ]
      : []),
  ];

  const recurringRowActions: ActionDef<Donation>[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: Eye,
      onAction: (d) => router.push(`/dashboard/donations/${d.id}`),
    },
    {
      id: 'cancel',
      label: 'Cancel Subscription',
      icon: Ban,
      variant: 'destructive',
      onAction: handleCancelRecurring,
    },
  ];

  const bulkActions: BulkActionDef<Donation>[] = [
    {
      id: 'export',
      label: 'Export Selected',
      icon: Download,
      onAction: (rows) => {
        const headers = ['Date', 'Donor', 'Amount', 'Campaign', 'Status'];
        const csvRows = rows.map(r => [r.date, r.donorName, r.amount, r.campaign, r.status].join(','));
        const csv = [headers.join(','), ...csvRows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `donations-export-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${rows.length} donations`);
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete-all',
            label: 'Delete Selected',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: (rows: Donation[]) => {
              if (!window.confirm(`Delete ${rows.length} donations? This action cannot be undone.`)) return;
              rows.forEach((d) => deleteDonation(d.id));
              toast.success(`Deleting ${rows.length} donations`);
            },
          },
        ]
      : []),
  ];

  const columns: ColumnDef<Donation>[] = [
    {
      id: 'donor',
      accessorFn: (row) => row.donorName,
      header: 'Donor',
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="flex items-center gap-3 py-0.5">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                d.avatarColor
              )}
            >
              {d.initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">
                {d.donorName}
              </span>
              {d.receiptNumber && (
                <span className="font-mono text-[10px] text-muted-foreground">
                  {d.receiptNumber}
                </span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'amount',
      header: 'Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => {
        const d = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold tabular-nums text-foreground">
              {formatCurrency(d.amount)}
            </span>
            {d.isRecurring && (
              <span className="inline-flex items-center gap-1 rounded-full bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-medium text-violet-700 dark:text-violet-400 border border-violet-500/20">
                <RefreshCw className="h-2.5 w-2.5" />
                {FREQUENCY_LABELS[d.recurringFrequency || ''] || 'Recurring'}
              </span>
            )}
          </div>
        );
      },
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
        const cfg = STATUS_CONFIG[row.original.status] || STATUS_CONFIG.completed;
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
      accessorKey: 'paymentMethod',
      header: 'Method',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(PAYMENT_CONFIG).map(([value, { label }]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => {
        const cfg = PAYMENT_CONFIG[row.original.paymentMethod] || PAYMENT_CONFIG.cash;
        const Icon = cfg.icon;
        return (
          <div className="flex items-center gap-1.5">
            <Icon className={cn('h-3.5 w-3.5 shrink-0', cfg.cls)} />
            <span className="text-[12px] text-foreground">{cfg.label}</span>
          </div>
        );
      },
    },
    {
      accessorKey: 'campaign',
      header: 'Campaign',
      cell: ({ row }) => {
        const campaign = row.original.campaign;
        return campaign ? (
          <span className="inline-flex items-center rounded-md border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[11px] font-medium text-foreground/70">
            {campaign}
          </span>
        ) : (
          <span className="text-[12px] text-muted-foreground">General</span>
        );
      },
    },
    {
      accessorKey: 'date',
      header: 'Date',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {formatDate(row.original.date)}
        </span>
      ),
    },
  ];

  const recurringColumns: ColumnDef<Donation>[] = [
    columns[0]!, // donor
    {
      accessorKey: 'amount',
      header: 'Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => (
        <span className="text-[13px] font-semibold tabular-nums text-foreground">
          {formatCurrency(row.original.amount)}
        </span>
      ),
    },
    {
      id: 'frequency',
      accessorFn: (row) => row.recurringFrequency,
      header: 'Frequency',
      cell: ({ row }) => {
        const freq = row.original.recurringFrequency;
        return (
          <span className="inline-flex items-center gap-1 rounded-md border border-violet-500/20 bg-violet-500/10 px-2 py-0.5 text-[11px] font-medium text-violet-700 dark:text-violet-400">
            <CalendarClock className="h-3 w-3" />
            {FREQUENCY_LABELS[freq || ''] || 'Unknown'}
          </span>
        );
      },
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const cfg = STATUS_CONFIG[row.original.status] || STATUS_CONFIG.completed;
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
      accessorKey: 'date',
      header: 'Last Charge',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {formatDate(row.original.date)}
        </span>
      ),
    },
  ];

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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Donations</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {donations.length} transactions · {formatCurrency(stats.totalAmount)} collected
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => toast.success('Exporting donations...')}
          >
            <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
            Export
          </Button>
          {canCreate && (
            <Button size="sm" onClick={() => setRecordOpen(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              Record Donation
            </Button>
          )}
        </div>
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="overview" variant="underline">
              Overview
            </TabsTrigger>
            <TabsTrigger value="transactions" variant="underline">
              Transactions
            </TabsTrigger>
            <TabsTrigger value="recurring" variant="underline">
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Recurring
              {recurringStats.activeCount > 0 && (
                <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500/15 px-1 text-[10px] font-semibold tabular-nums text-violet-700 dark:text-violet-400">
                  {recurringStats.activeCount}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="analytics" variant="underline">
              Analytics
            </TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-5">
            {stats.pendingCount > 0 && (
              <div className="relative overflow-hidden rounded-lg border border-amber-500/[0.22] bg-amber-500/[0.03] px-4 py-3">
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-amber-500/[0.06] via-transparent to-transparent" />
                <div className="relative flex items-start gap-3">
                  <div className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-amber-500/10">
                    <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-amber-700 dark:text-amber-400 mb-0.5">
                      AI Insight
                    </p>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {stats.pendingCount} donation{stats.pendingCount > 1 ? 's' : ''} pending
                      </span>{' '}
                      ({formatCurrency(stats.pendingAmount)}) — follow up now to improve collection
                      rate.{' '}
                      <button
                        className="inline-flex items-center gap-0.5 font-medium text-amber-600 dark:text-amber-400 hover:underline"
                        onClick={() => setTab('transactions')}
                      >
                        View pending <ArrowRight className="h-3 w-3" />
                      </button>
                    </p>
                  </div>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-4">
              <StatCard
                title="Total Raised"
                value={formatCurrency(stats.totalAmount)}
                icon={DollarSign}
                trend={{ value: 15.3, label: 'vs last month' }}
                delay={0}
              />
              <StatCard
                title="Transactions"
                value={stats.completedCount}
                icon={TrendingUp}
                trend={{ value: 8.7, label: 'vs last month' }}
                delay={0.05}
              />
              <StatCard
                title="Average Donation"
                value={formatCurrency(stats.avgDonation)}
                icon={TrendingUp}
                delay={0.1}
              />
              <StatCard
                title="Monthly Recurring"
                value={formatCurrency(recurringStats.mrr)}
                icon={RefreshCw}
                subtitle={`${recurringStats.activeCount} active`}
                delay={0.15}
              />
            </div>

            {/* Status summary */}
            <div className="grid gap-3 sm:grid-cols-4">
              {(
                Object.entries(STATUS_CONFIG) as [
                  DonationStatus,
                  (typeof STATUS_CONFIG)[DonationStatus],
                ][]
              ).map(([key, cfg]) => {
                const count = donations.filter((d: any) => d.status === key).length;
                const Icon = cfg.icon;
                return (
                  <div key={key} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                    <div className="flex items-center gap-2 mb-1">
                      <Icon
                        className={cn(
                          'h-3.5 w-3.5',
                          key === 'completed'
                            ? 'text-emerald-500'
                            : key === 'pending'
                              ? 'text-amber-500'
                              : key === 'failed'
                                ? 'text-red-500'
                                : 'text-slate-400'
                        )}
                      />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-[22px] font-bold tabular-nums text-foreground">{count}</p>
                  </div>
                );
              })}
            </div>
          </TabsContent>

          {/* Transactions */}
          <TabsContent value="transactions">
            <DataTable
              columns={columns}
              data={donations}
              globalFilter={globalFilter}
              onGlobalFilterChange={setGlobalFilter}
              onRowClick={(d) => router.push(`/dashboard/donations/${d.id}`)}
              enableRowSelection
              actions={rowActions}
              bulkActions={bulkActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={DollarSign}
                  title="No donations yet"
                  description="Record your first donation to get started"
                  action={
                    <Button size="sm" onClick={() => setRecordOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Record Donation
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>

          {/* Recurring */}
          <TabsContent value="recurring" className="space-y-5">
            {/* Recurring KPIs */}
            <div className="grid gap-3 sm:grid-cols-3">
              <StatCard
                title="Monthly Recurring Revenue"
                value={formatCurrency(recurringStats.mrr)}
                icon={RefreshCw}
                delay={0}
              />
              <StatCard
                title="Annual Recurring Revenue"
                value={formatCurrency(recurringStats.arr)}
                icon={TrendingUp}
                delay={0.05}
              />
              <StatCard
                title="Active Subscriptions"
                value={recurringStats.activeCount}
                icon={CalendarClock}
                delay={0.1}
              />
            </div>

            {/* Frequency breakdown */}
            {recurringStats.activeCount > 0 && (
              <div className="grid gap-3 sm:grid-cols-3">
                {(['monthly', 'quarterly', 'annually'] as const).map((freq) => (
                  <div key={freq} className="rounded-lg border border-border/60 bg-card px-4 py-3">
                    <div className="flex items-center gap-2 mb-1">
                      <CalendarClock className="h-3.5 w-3.5 text-violet-500" />
                      <span className="text-[11px] font-medium text-muted-foreground">
                        {FREQUENCY_LABELS[freq]}
                      </span>
                    </div>
                    <p className="text-[22px] font-bold tabular-nums text-foreground">
                      {recurringStats.byFrequency[freq]}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {/* Recurring donations table */}
            <DataTable
              columns={recurringColumns}
              data={recurringDonations}
              globalFilter={recurringFilter}
              onGlobalFilterChange={setRecurringFilter}
              onRowClick={(d) => router.push(`/dashboard/donations/${d.id}`)}
              enableRowSelection
              actions={recurringRowActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              loading={recurringLoading}
              emptyState={
                <EmptyState
                  icon={RefreshCw}
                  title="No recurring donations"
                  description="When donors set up recurring gifts, they'll appear here"
                  action={
                    <Button size="sm" onClick={() => setRecordOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Record Donation
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>

          {/* Analytics */}
          <TabsContent value="analytics" className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {/* By payment method */}
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  By Payment Method
                </p>
                <div className="space-y-3">
                  {methodBreakdown.map(({ method, count, amount, pct }) => {
                    const cfg = PAYMENT_CONFIG[method] || PAYMENT_CONFIG.cash;
                    const Icon = cfg.icon;
                    return (
                      <div key={method} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className={cn('flex items-center gap-1.5 font-medium', cfg.cls)}>
                            <Icon className="h-3.5 w-3.5" />
                            {cfg.label}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {formatCurrency(amount)} <span className="text-[11px]">({count})</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-primary/60 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* By campaign */}
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  By Campaign
                </p>
                <div className="space-y-3">
                  {campaignBreakdown.map(({ campaign, amount, count, pct }) => (
                    <div key={campaign} className="space-y-1.5">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="font-medium text-foreground truncate max-w-[140px]">
                          {campaign}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrency(amount)} <span className="text-[11px]">({count})</span>
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-500/70 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </motion.div>

      <RecordDonationSheet open={recordOpen} onClose={() => setRecordOpen(false)} />
    </motion.div>
  );
}
