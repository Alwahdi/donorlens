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
  type ColumnDef,
  type SavedView,
} from '@dl/ui/components/ui';
import {
  Plus,
  DollarSign,
  ArrowDownToLine,
  CreditCard,
  Building2,
  Banknote,
  FileCheck,
  CheckCircle2,
  Clock,
  XCircle,
  RotateCcw,
  RefreshCw,
  CalendarClock,
} from 'lucide-react';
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
import { useActions } from '@/lib/actions/use-actions';
import { useActionDeps } from '@/lib/actions/use-action-deps';
import { donationCapabilities } from '@/lib/actions/modules/donations';
import { useSavedViews } from '@/hooks/useSavedViews';

type DonationStatus = 'completed' | 'pending' | 'failed' | 'refunded';
type PaymentMethod =
  | 'card'
  | 'bank'
  | 'cash'
  | 'check'
  | 'zelle'
  | 'venmo'
  | 'paypal'
  | 'ach'
  | 'stripe_card'
  | 'stripe_ach';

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
  zelle: { label: 'Zelle', icon: Banknote, cls: 'text-purple-600 dark:text-purple-400' },
  venmo: { label: 'Venmo', icon: Banknote, cls: 'text-sky-600 dark:text-sky-400' },
  paypal: { label: 'PayPal', icon: Banknote, cls: 'text-indigo-600 dark:text-indigo-400' },
  ach: { label: 'ACH', icon: Building2, cls: 'text-violet-600 dark:text-violet-400' },
  stripe_card: { label: 'Stripe Card', icon: CreditCard, cls: 'text-blue-600 dark:text-blue-400' },
  stripe_ach: { label: 'Stripe ACH', icon: Building2, cls: 'text-violet-600 dark:text-violet-400' },
};

const FREQUENCY_LABELS: Record<string, string> = {
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annually: 'Annually',
};

// ---------------------------------------------------------------------------
// Preset views for donations table
// ---------------------------------------------------------------------------

const DONATION_PRESET_VIEWS: SavedView[] = [
  {
    id: 'preset-completed',
    name: 'Completed',
    isPreset: true,
    state: {
      sorting: [{ id: 'date', desc: true }],
      columnFilters: [{ id: 'status', value: ['completed'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-pending',
    name: 'Pending',
    isPreset: true,
    state: {
      sorting: [{ id: 'date', desc: true }],
      columnFilters: [{ id: 'status', value: ['pending'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-failed',
    name: 'Failed & Refunded',
    isPreset: true,
    state: {
      sorting: [{ id: 'date', desc: true }],
      columnFilters: [{ id: 'status', value: ['failed', 'refunded'] }],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
  {
    id: 'preset-high-value',
    name: 'High Value',
    isPreset: true,
    state: {
      sorting: [{ id: 'amount', desc: true }],
      columnFilters: [],
      globalFilter: '',
      columnVisibility: {},
      columnOrder: [],
      pagination: { pageIndex: 0, pageSize: 10 },
    },
  },
];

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
  const [tab, setTab] = useState('transactions');
  const { can } = usePermissions();
  const canCreate = can(Permission.DONATION_CREATE);

  const deleteMutation = useMemo(
    () => ({ mutate: deleteDonation, mutateAsync: deleteDonation }),
    [deleteDonation]
  );
  const actionDeps = useActionDeps({
    mutations: {
      remove: deleteMutation,
      cancelRecurring: cancelRecurring,
    },
  });
  const { sheetState } = actionDeps;
  const { forRow, forBulk } = useActions(donationCapabilities);
  const rowActions = useMemo(() => forRow(actionDeps), [forRow, actionDeps]);
  const bulkActions = useMemo(() => forBulk(actionDeps), [forBulk, actionDeps]);

  const recurringRowActions = useMemo(
    () => forRow(actionDeps).filter((a) => a.id === 'view-details' || a.id === 'cancel-recurring'),
    [forRow, actionDeps]
  );

  const savedViews = useSavedViews('donations', () => ({
    sorting: [],
    columnFilters: [],
    globalFilter,
    columnVisibility: {},
    columnOrder: [],
    pagination: { pageIndex: 0, pageSize: 10 },
  }));

  const allViews = useMemo(
    () => [...savedViews.views, ...DONATION_PRESET_VIEWS],
    [savedViews.views]
  );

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
      (d: { status: string }) => d.status === 'completed' || d.status === 'pending'
    );
    const mrr = computeMrr(recurringDonations);
    const byFrequency = { monthly: 0, quarterly: 0, annually: 0 };
    for (const d of active) {
      const freq = d.recurringFrequency as keyof typeof byFrequency;
      if (freq in byFrequency) byFrequency[freq]++;
    }
    return { activeCount: active.length, mrr, arr: mrr * 12, byFrequency };
  }, [recurringDonations]);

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
            onClick={() => {
              const headers = [
                'Date',
                'Donor',
                'Amount',
                'Campaign',
                'Status',
                'Payment Method',
                'Receipt #',
              ];
              const csvRows = donations.map((d: Donation) =>
                [
                  d.date,
                  `"${d.donorName}"`,
                  d.amount,
                  d.campaign || 'General',
                  d.status,
                  d.paymentMethod,
                  d.receiptNumber || '',
                ].join(',')
              );
              const csv = [headers.join(','), ...csvRows].join('\n');
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `donations-export-${new Date().toISOString().split('T')[0]}.csv`;
              a.click();
              URL.revokeObjectURL(url);
              actionDeps.toast.success(`Exported ${donations.length} donations`);
            }}
          >
            <ArrowDownToLine className="mr-1.5 h-3.5 w-3.5" />
            Export
          </Button>
          {canCreate && (
            <Button size="sm" onClick={() => sheetState.openSheet('record-donation')}>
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
          </TabsList>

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
              enableColumnManager
              enableExport
              exportFilename="donations"
              savedViews={allViews}
              activeViewId={savedViews.activeViewId}
              onSelectView={savedViews.onSelectView}
              onSaveView={savedViews.onSaveView}
              onDeleteView={savedViews.onDeleteView}
              onRenameView={savedViews.onRenameView}
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={DollarSign}
                  title="No donations yet"
                  description="Record your first donation to get started"
                  action={
                    <Button size="sm" onClick={() => sheetState.openSheet('record-donation')}>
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
                    <Button size="sm" onClick={() => sheetState.openSheet('record-donation')}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Record Donation
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>
        </Tabs>
      </motion.div>

      <RecordDonationSheet
        open={sheetState.isOpen('record-donation')}
        onClose={() => sheetState.closeSheet('record-donation')}
      />
    </motion.div>
  );
}
