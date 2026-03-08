'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { CreatePledgeSheet } from '@/components/pledges/create-pledge-sheet';
import {
  DataTable,
  Button,
  type ColumnDef,
} from '@dl/ui/components/ui';
import { Plus, HandCoins } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';
import {
  usePledgeListQuery,
  usePledgeStatsQuery,
  type Pledge,
} from '@dl/api';

type PledgeStatus = 'active' | 'fulfilled' | 'overdue' | 'cancelled' | 'written_off';
type PledgeSchedule = 'one_time' | 'monthly' | 'quarterly' | 'annual';

const STATUS_CONFIG: Record<
  PledgeStatus,
  { label: string; dot: string; badge: string }
> = {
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

const AVATAR_COLORS = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'bg-rose-500/10 text-rose-700 dark:text-rose-400',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]!;
}

function getInitials(first?: string, last?: string, email?: string): string {
  if (first || last) return `${(first ?? '')[0] ?? ''}${(last ?? '')[0] ?? ''}`.toUpperCase();
  return (email ?? '?')[0]!.toUpperCase();
}

export default function PledgesPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const { can } = usePermissions();
  const canCreate = can(Permission.DONATION_CREATE);

  const { data: pledges = [], isLoading } = usePledgeListQuery({});
  const { data: stats } = usePledgeStatsQuery();

  const columns: ColumnDef<Pledge>[] = [
    {
      id: 'donor',
      accessorFn: (row) => `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
      header: 'Donor',
      cell: ({ row }) => {
        const d = row.original;
        const fullName = `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || (d.email ?? 'Unknown');
        const initials = getInitials(d.firstName, d.lastName, d.email);
        return (
          <div className="flex items-center gap-3 py-0.5">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                getAvatarColor(fullName)
              )}
            >
              {initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">{fullName}</span>
              {d.email && (
                <span className="truncate text-[11px] text-muted-foreground">{d.email}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'totalAmount',
      header: 'Total Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => (
        <span className="text-[13px] font-semibold tabular-nums text-foreground">
          {formatCurrency(row.original.totalAmount)}
        </span>
      ),
    },
    {
      accessorKey: 'paidAmount',
      header: 'Paid Amount',
      meta: { type: 'currency' as const },
      cell: ({ row }) => (
        <span className="text-[13px] tabular-nums text-foreground">
          {formatCurrency(row.original.paidAmount)}
        </span>
      ),
    },
    {
      id: 'progress',
      header: 'Progress',
      cell: ({ row }) => {
        const pct = Number(row.original.fulfillmentPct ?? (
          Number(row.original.totalAmount) > 0
            ? (Number(row.original.paidAmount) / Number(row.original.totalAmount)) * 100
            : 0
        ));
        return (
          <div className="flex items-center gap-2.5 min-w-[120px]">
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  pct >= 100 ? 'bg-emerald-500' : pct > 0 ? 'bg-blue-500' : 'bg-muted-foreground/20'
                )}
                style={{ width: `${Math.min(pct, 100)}%` }}
              />
            </div>
            <span className="text-[11px] tabular-nums text-muted-foreground w-10 text-right">
              {pct.toFixed(0)}%
            </span>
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
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {formatDate(row.original.startDate)}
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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Pledges</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {stats?.countByStatus?.active ?? 0} active pledges · {formatCurrency(stats?.totalPledgedActive ?? 0)} pledged
          </p>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => setShowCreate(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            New Pledge
          </Button>
        )}
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants}>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <StatCard
            title="Active Pledges"
            value={stats?.countByStatus?.active ?? 0}
            accent="blue"
            delay={0}
          />
          <StatCard
            title="Total Pledged"
            value={formatCurrency(stats?.totalPledgedActive ?? 0)}
            accent="violet"
            delay={0.05}
          />
          <StatCard
            title="Paid"
            value={formatCurrency(stats?.totalReceived ?? 0)}
            accent="emerald"
            delay={0.1}
          />
          <StatCard
            title="Outstanding"
            value={formatCurrency((stats?.totalPledgedActive ?? 0) - (stats?.totalReceived ?? 0))}
            accent="amber"
            delay={0.15}
          />
          <StatCard
            title="Fulfillment Rate"
            value={`${(stats?.fulfillmentRate ?? 0).toFixed(1)}%`}
            accent="cyan"
            delay={0.2}
          />
          <StatCard
            title="Overdue"
            value={stats?.overdueCount ?? 0}
            accent="red"
            delay={0.25}
          />
        </div>
      </motion.div>

      {/* Table */}
      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={pledges}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          onRowClick={(p) => router.push(`/dashboard/pledges/${p.id}`)}
          pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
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
