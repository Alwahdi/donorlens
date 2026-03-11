'use client';

import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowLeft } from 'lucide-react';
import { DataTable, Button, ProgressCell, type ColumnDef } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { StatCard } from '@/components/ui/stat-card';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatCurrency } from '@/lib/format';
import { usePledgeReportsQuery, usePledgeStatsQuery, type PledgeReport } from '@dl/api';

const STATUS_DOTS: Record<string, { label: string; dot: string; badge: string }> = {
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

type ReportRow = PledgeReport & { id: string };

const columns: ColumnDef<ReportRow>[] = [
  {
    accessorKey: 'campaignName',
    header: 'Campaign',
    cell: ({ row }) => (
      <span className="text-[13px] font-semibold text-foreground">
        {row.original.campaignName || 'No campaign'}
      </span>
    ),
  },
  {
    accessorKey: 'pledgeCount',
    header: 'Pledges',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-foreground">{row.original.pledgeCount}</span>
    ),
  },
  {
    accessorKey: 'totalPledged',
    header: 'Total Pledged',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <span className="text-[13px] font-semibold tabular-nums text-foreground">
        {formatCurrency(row.original.totalPledged)}
      </span>
    ),
  },
  {
    accessorKey: 'totalPaid',
    header: 'Total Paid',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-foreground">
        {formatCurrency(row.original.totalPaid)}
      </span>
    ),
  },
  {
    id: 'fulfillmentRate',
    accessorKey: 'fulfillmentRate',
    header: 'Fulfillment',
    cell: ({ row }) => (
      <ProgressCell value={row.original.fulfillmentRate} className="min-w-[120px]" />
    ),
  },
];

export default function PledgeReportsPage() {
  const router = useRouter();
  const { data: reports = [], isLoading: reportsLoading } = usePledgeReportsQuery();
  const { data: stats } = usePledgeStatsQuery();

  const sortedReports = [...reports]
    .sort((a, b) => b.totalPledged - a.totalPledged)
    .map((r) => ({ ...r, id: r.campaignId ?? 'uncategorized' }));

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/dashboard/pledges')}
            className="h-8 w-8 p-0"
          >
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
              Pledge Reports
            </h1>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              Fulfillment reports grouped by campaign
            </p>
          </div>
        </div>
      </motion.div>

      {/* Summary cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="Total Active Pledged"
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
          title="Overall Fulfillment"
          value={`${(stats?.fulfillmentRate ?? 0).toFixed(1)}%`}
          accent="violet"
          delay={0.1}
        />
        <StatCard
          title="Overdue"
          value={`${stats?.overdueCount ?? 0} (${formatCurrency(stats?.overdueAmount ?? 0)})`}
          accent="red"
          delay={0.15}
        />
      </motion.div>

      {/* Status breakdown */}
      {stats?.countByStatus && Object.keys(stats.countByStatus).length > 0 && (
        <motion.div variants={itemVariants} className="flex items-center gap-2 flex-wrap">
          {Object.entries(stats.countByStatus).map(([status, count]) => {
            const cfg = STATUS_DOTS[status];
            if (!cfg || count === 0) return null;
            return (
              <span
                key={status}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                  cfg.badge
                )}
              >
                <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
                {cfg.label}
                <span className="tabular-nums">{count}</span>
              </span>
            );
          })}
        </motion.div>
      )}

      {/* Campaign reports table */}
      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={sortedReports}
          enableExport
          exportFilename="pledge-reports"
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={reportsLoading}
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
