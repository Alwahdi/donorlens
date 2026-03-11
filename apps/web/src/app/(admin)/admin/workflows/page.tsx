'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { Workflow, Pause, Play } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminWorkflows, useToggleWorkflow } from '@/hooks/useAdminQuery';

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'secondary' | 'destructive'> = {
  active: 'success',
  draft: 'secondary',
  paused: 'warning',
  archived: 'secondary',
};

const TRIGGER_LABELS: Record<string, string> = {
  event: 'Event',
  schedule: 'Schedule',
  segment_enter: 'Segment',
  manual: 'Manual',
};

type AdminWorkflow = {
  id: string;
  name: string;
  status: string;
  trigger_type: string;
  run_count: number;
  last_run_at: string | null;
  org_name: string;
  error_count: number;
  created_at: string;
};

export default function AdminWorkflowsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const { data, isLoading } = useAdminWorkflows({ page: 1, limit: 500 });
  const workflows = (data?.data ?? []) as AdminWorkflow[];
  const toggleWorkflow = useToggleWorkflow();

  const columns: ColumnDef<AdminWorkflow>[] = [
    {
      accessorKey: 'name',
      header: 'Workflow',
      cell: ({ row }) => (
        <span className="text-[13px] font-medium text-foreground">{row.original.name}</span>
      ),
    },
    {
      accessorKey: 'org_name',
      header: 'Organization',
      cell: ({ row }) => (
        <span className="text-[13px] text-foreground">{row.original.org_name}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: [
          { label: 'Active', value: 'active' },
          { label: 'Draft', value: 'draft' },
          { label: 'Paused', value: 'paused' },
          { label: 'Archived', value: 'archived' },
        ],
      },
      cell: ({ row }) => (
        <Badge variant={STATUS_VARIANTS[row.original.status] ?? 'secondary'} size="sm">
          {row.original.status}
        </Badge>
      ),
    },
    {
      accessorKey: 'trigger_type',
      header: 'Trigger',
      cell: ({ row }) => (
        <Badge variant="outline" size="sm">
          {TRIGGER_LABELS[row.original.trigger_type] ?? row.original.trigger_type}
        </Badge>
      ),
    },
    {
      accessorKey: 'run_count',
      header: 'Runs',
      cell: ({ row }) => (
        <span className="text-[13px] tabular-nums text-foreground">
          {Number(row.original.run_count)}
        </span>
      ),
    },
    {
      accessorKey: 'error_count',
      header: 'Errors',
      cell: ({ row }) => {
        const errors = Number(row.original.error_count);
        return (
          <span
            className={`text-[13px] tabular-nums ${errors > 0 ? 'text-red-500 font-medium' : 'text-muted-foreground'}`}
          >
            {errors}
          </span>
        );
      },
    },
    {
      id: 'last_run',
      header: 'Last Run',
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-muted-foreground">
          {row.original.last_run_at ? formatRelativeDate(row.original.last_run_at) : '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: '',
      cell: ({ row }) => {
        const isActive = row.original.status === 'active';
        const isPaused = row.original.status === 'paused';
        if (!isActive && !isPaused) return null;
        return (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleWorkflow.mutate({ id: row.original.id, enable: !isActive })}
            disabled={toggleWorkflow.isPending}
          >
            {isActive ? (
              <>
                <Pause className="mr-1 h-3 w-3" /> Pause
              </>
            ) : (
              <>
                <Play className="mr-1 h-3 w-3" /> Resume
              </>
            )}
          </Button>
        );
      },
    },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Workflows</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {workflows.length} workflows across all organizations
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={workflows}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Workflow className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No workflows found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
