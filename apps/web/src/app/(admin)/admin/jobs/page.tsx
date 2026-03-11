'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Cog, CheckCircle2, XCircle, Clock, Loader2, Play } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAdminJobs } from '@/hooks/useAdminQuery';

function statusVariant(status: string): 'success' | 'destructive' | 'warning' | 'secondary' {
  switch (status) {
    case 'completed':
      return 'success';
    case 'failed':
      return 'destructive';
    case 'running':
    case 'active':
      return 'warning';
    default:
      return 'secondary';
  }
}

const jobColumns: ColumnDef<any>[] = [
  {
    accessorKey: 'job_name',
    header: 'Job',
    cell: ({ row }) => (
      <div>
        <span className="text-[12px] font-medium text-foreground">{row.original.job_name}</span>
        {row.original.queue_name && (
          <span className="ml-2 text-[11px] text-muted-foreground">
            ({row.original.queue_name})
          </span>
        )}
      </div>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    cell: ({ row }) => (
      <Badge variant={statusVariant(row.original.status)} size="sm">
        {row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: 'attempts',
    header: 'Attempts',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {row.original.attempts ?? 0}
      </span>
    ),
  },
  {
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
  {
    accessorKey: 'started_at',
    header: 'Started',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.started_at ? formatRelativeDate(row.original.started_at) : '--'}
      </span>
    ),
  },
  {
    accessorKey: 'completed_at',
    header: 'Completed',
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {row.original.completed_at ? formatRelativeDate(row.original.completed_at) : '--'}
      </span>
    ),
  },
  {
    accessorKey: 'error',
    header: 'Error',
    cell: ({ row }) => {
      const err = row.original.error;
      if (!err) return <span className="text-[11px] text-muted-foreground">--</span>;
      return (
        <span
          className="text-[11px] text-red-600 dark:text-red-400 max-w-[200px] truncate block"
          title={err}
        >
          {err}
        </span>
      );
    },
  },
];

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className="text-[12px] text-muted-foreground">{label}</span>
      </div>
      <p className="mt-1 text-[18px] font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

export default function AdminJobsPage() {
  const { data, isLoading, dataUpdatedAt } = useAdminJobs();
  const [filter, setFilter] = useState('');

  const jobs = data?.jobs ?? [];
  const statsArr = data?.stats ?? [];

  const statMap = Object.fromEntries(statsArr.map((s: any) => [s.status, Number(s.count)]));

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Background Jobs
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Monitor import/export and background job execution.
          </p>
        </div>
        <span className="flex items-center gap-2 text-[11px] text-muted-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
          </span>
          Auto-refresh 15s
          {dataUpdatedAt > 0 && <> &middot; {new Date(dataUpdatedAt).toLocaleTimeString()}</>}
        </span>
      </motion.div>

      {/* 24h Stats */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={CheckCircle2}
          label="Completed (24h)"
          value={String(statMap.completed ?? 0)}
          color="text-emerald-500"
        />
        <StatCard
          icon={Play}
          label="Running"
          value={String((statMap.running ?? 0) + (statMap.active ?? 0))}
          color="text-blue-500"
        />
        <StatCard
          icon={XCircle}
          label="Failed (24h)"
          value={String(statMap.failed ?? 0)}
          color="text-red-500"
        />
        <StatCard
          icon={Clock}
          label="Pending"
          value={String((statMap.pending ?? 0) + (statMap.queued ?? 0) + (statMap.waiting ?? 0))}
          color="text-amber-500"
        />
      </motion.div>

      {/* Job Table */}
      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <Cog className="h-4 w-4 text-muted-foreground" />
              Recent Jobs ({jobs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <DataTable
              columns={jobColumns}
              data={jobs}
              globalFilter={filter}
              onGlobalFilterChange={setFilter}
              pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50, 100] }}
              loading={isLoading}
              emptyState={
                <div className="flex flex-col items-center gap-2 py-8">
                  <Cog className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-[13px] text-muted-foreground">No background jobs found</p>
                  <p className="text-[11px] text-muted-foreground">
                    Jobs will appear here when import/export or scheduled tasks run.
                  </p>
                </div>
              }
              density="normal"
            />
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
