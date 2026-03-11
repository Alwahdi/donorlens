'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { CreatePledgeSheet } from '@/components/pledges/create-pledge-sheet';
import {
  DataTable,
  Button,
  AvatarNameCell,
  CurrencyCell,
  DateCell,
  ProgressCell,
  type ColumnDef,
} from '@dl/ui/components/ui';
import { Plus, HandCoins, BarChart3 } from 'lucide-react';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatCurrency } from '@/lib/format';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';
import { usePledgeListQuery, usePledgeStatsQuery, type Pledge } from '@dl/api';
import { useSavedViews } from '@/hooks/useSavedViews';

type PledgeStatus = 'active' | 'fulfilled' | 'overdue' | 'cancelled' | 'written_off';
type PledgeSchedule = 'one_time' | 'monthly' | 'quarterly' | 'annual';

const STATUS_CONFIG: Record<PledgeStatus, { label: string; dot: string; badge: string }> = {
  active: {
    label: 'Active',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  fulfilled: {
    label: 'Fulfilled',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  overdue: {
    label: 'Overdue',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  cancelled: {
    label: 'Cancelled',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  written_off: {
    label: 'Written Off',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const SCHEDULE_LABELS: Record<PledgeSchedule, string> = {
  one_time: 'One-Time',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  annual: 'Annual',
};

function getInitials(first?: string, last?: string, email?: string): string {
  if (first || last) return `${(first ?? '')[0] ?? ''}${(last ?? '')[0] ?? ''}`.toUpperCase();
  return (email ?? '?')[0]!.toUpperCase();
}

export default function PledgesPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);
  const { can } = usePermissions();
  const canCreate = can(Permission.DONATION_CREATE);

  const { data: pledges = [], isLoading } = usePledgeListQuery(
    statusFilter ? { status: statusFilter as any } : {}
  );
  const { data: stats } = usePledgeStatsQuery();

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    if (stats?.countByStatus) {
      Object.assign(counts, stats.countByStatus);
    }
    return counts;
  }, [stats]);

  const savedViews = useSavedViews('pledges', () => ({
    sorting: [],
    columnFilters: [],
    globalFilter: globalFilter ?? '',
    columnVisibility: {},
    columnOrder: [],
    pagination: { pageIndex: 0, pageSize: 10 },
  }));

  const columns: ColumnDef<Pledge>[] = [
    {
      id: 'donor',
      accessorFn: (row) => `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
      header: 'Donor',
      cell: ({ row }) => {
        const d = row.original;
        const fullName =
          `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || (d.email ?? 'Unknown');
        return (
          <AvatarNameCell
            name={fullName}
            subtitle={d.email ?? undefined}
            fallbackInitials={getInitials(d.firstName, d.lastName, d.email)}
            href={`/dashboard/pledges/${d.id}`}
          />
        );
      },
    },
    {
      accessorKey: 'totalAmount',
      header: 'Total Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => <CurrencyCell amount={Number(row.original.totalAmount)} />,
    },
    {
      accessorKey: 'paidAmount',
      header: 'Paid Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => <CurrencyCell amount={Number(row.original.paidAmount)} />,
    },
    {
      id: 'progress',
      header: 'Progress',
      cell: ({ row }) => {
        const pct = Number(
          row.original.fulfillmentPct ??
            (Number(row.original.totalAmount) > 0
              ? (Number(row.original.paidAmount) / Number(row.original.totalAmount)) * 100
              : 0)
        );
        return <ProgressCell value={pct} className="min-w-[120px]" />;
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
        const cfg = STATUS_CONFIG[row.original.status as PledgeStatus] ?? STATUS_CONFIG.active;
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
      accessorKey: 'schedule',
      header: 'Schedule',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(SCHEDULE_LABELS).map(([value, label]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => (
        <span className="text-[12px] text-foreground">
          {SCHEDULE_LABELS[row.original.schedule as PledgeSchedule] ?? row.original.schedule}
        </span>
      ),
    },
    {
      accessorKey: 'startDate',
      header: 'Start Date',
      meta: { type: 'date' as const },
      cell: ({ row }) => <DateCell date={row.original.startDate} />,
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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Pledges</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{pledges.length} pledges</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/dashboard/pledges/reports')}
          >
            <BarChart3 className="mr-1.5 h-3.5 w-3.5" />
            Reports
          </Button>
          {canCreate && (
            <Button size="sm" onClick={() => setShowCreate(true)}>
              <Plus className="mr-1.5 h-3.5 w-3.5" />
              New Pledge
            </Button>
          )}
        </div>
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          title="Active Pledged"
          value={formatCurrency(stats?.totalPledgedActive ?? 0)}
          accent="blue"
          delay={0}
        />
        <StatCard
          title="Total Received"
          value={formatCurrency(stats?.totalReceived ?? 0)}
          accent="emerald"
          delay={0.05}
        />
        <StatCard
          title="Fulfillment Rate"
          value={`${(stats?.fulfillmentRate ?? 0).toFixed(1)}%`}
          accent="violet"
          delay={0.1}
        />
        <StatCard title="Overdue" value={stats?.overdueCount ?? 0} accent="red" delay={0.15} />
        <StatCard
          title="Overdue Amount"
          value={formatCurrency(stats?.overdueAmount ?? 0)}
          accent="amber"
          delay={0.2}
        />
      </motion.div>

      {/* Status filter chips */}
      <motion.div variants={itemVariants} className="flex items-center gap-2 flex-wrap">
        <button
          onClick={() => setStatusFilter(null)}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[12px] font-medium transition-colors',
            statusFilter === null
              ? 'border-primary/30 bg-primary/10 text-primary'
              : 'border-border/60 bg-card text-muted-foreground hover:text-foreground'
          )}
        >
          All
        </button>
        {(
          Object.entries(STATUS_CONFIG) as [PledgeStatus, (typeof STATUS_CONFIG)[PledgeStatus]][]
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
          data={pledges}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          enableUrlState
          enableExport
          exportFilename="pledges"
          onRowClick={(p) => router.push(`/dashboard/pledges/${p.id}`)}
          pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          savedViews={savedViews.views}
          activeViewId={savedViews.activeViewId}
          onSelectView={savedViews.onSelectView}
          onSaveView={savedViews.onSaveView}
          onDeleteView={savedViews.onDeleteView}
          onRenameView={savedViews.onRenameView}
          enableColumnManager
          emptyState={
            <EmptyState
              icon={HandCoins}
              title="No pledges yet"
              description="Create your first pledge to start tracking donor commitments"
              action={
                canCreate ? (
                  <Button size="sm" onClick={() => setShowCreate(true)}>
                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                    New Pledge
                  </Button>
                ) : undefined
              }
            />
          }
          density="normal"
        />
      </motion.div>

      <CreatePledgeSheet open={showCreate} onClose={() => setShowCreate(false)} />
    </motion.div>
  );
}
