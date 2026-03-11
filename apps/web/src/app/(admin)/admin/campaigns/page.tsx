'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Megaphone } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminCampaigns } from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'secondary' | 'destructive'> = {
  active: 'success',
  draft: 'secondary',
  paused: 'warning',
  completed: 'secondary',
};

type AdminCampaign = {
  id: string;
  name: string;
  status: string;
  goal_amount: number;
  raised_amount: number;
  start_date: string | null;
  end_date: string | null;
  org_name: string;
  donor_count: number;
  created_at: string;
};

const columns: ColumnDef<AdminCampaign>[] = [
  {
    accessorKey: 'name',
    header: 'Campaign',
    cell: ({ row }) => (
      <span className="text-[13px] font-medium text-foreground">{row.original.name}</span>
    ),
  },
  {
    accessorKey: 'org_name',
    header: 'Organization',
    cell: ({ row }) => <span className="text-[13px] text-foreground">{row.original.org_name}</span>,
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
        { label: 'Completed', value: 'completed' },
      ],
    },
    cell: ({ row }) => (
      <Badge variant={STATUS_VARIANTS[row.original.status] ?? 'secondary'} size="sm">
        {row.original.status}
      </Badge>
    ),
  },
  {
    id: 'progress',
    header: 'Progress',
    cell: ({ row }) => {
      const goal = Number(row.original.goal_amount) || 0;
      const raised = Number(row.original.raised_amount) || 0;
      const pct = goal > 0 ? Math.min(100, Math.round((raised / goal) * 100)) : 0;
      return (
        <div className="space-y-1">
          <span className="text-[12px] tabular-nums text-foreground">
            {formatCurrency(raised)} / {formatCurrency(goal)}
          </span>
          <div className="h-1.5 w-24 rounded-full bg-muted">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${pct}%` }} />
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: 'donor_count',
    header: 'Donors',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-foreground">
        {Number(row.original.donor_count)}
      </span>
    ),
  },
  {
    id: 'dates',
    header: 'Dates',
    cell: ({ row }) => (
      <span className="text-[12px] text-muted-foreground">
        {row.original.start_date ? new Date(row.original.start_date).toLocaleDateString() : '—'}
        {' → '}
        {row.original.end_date ? new Date(row.original.end_date).toLocaleDateString() : '—'}
      </span>
    ),
  },
  {
    id: 'created',
    accessorKey: 'created_at',
    header: 'Created',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at)}
      </span>
    ),
  },
];

export default function AdminCampaignsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const { data, isLoading } = useAdminCampaigns({ page: 1, limit: 500 });
  const campaigns = (data?.data ?? []) as AdminCampaign[];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Campaigns</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {campaigns.length} campaigns across all organizations
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={campaigns}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Megaphone className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No campaigns found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
