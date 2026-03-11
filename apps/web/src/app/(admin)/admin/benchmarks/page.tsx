'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { BarChart3, Loader2 } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminBenchmarks } from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const columns: ColumnDef<any>[] = [
  {
    accessorKey: 'name',
    header: 'Organization',
    cell: ({ row }) => (
      <span className="text-[12px] font-medium text-foreground">{row.original.name}</span>
    ),
  },
  {
    accessorKey: 'total_donations',
    header: 'Donations',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-foreground">
        {Number(row.original.total_donations).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'donation_volume',
    header: 'Volume',
    cell: ({ row }) => (
      <span className="text-[12px] font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
        {formatCurrency(Number(row.original.donation_volume))}
      </span>
    ),
  },
  {
    accessorKey: 'avg_gift',
    header: 'Avg Gift',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {formatCurrency(Number(row.original.avg_gift))}
      </span>
    ),
  },
  {
    accessorKey: 'donor_count',
    header: 'Donors',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-foreground">
        {Number(row.original.donor_count).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'campaign_count',
    header: 'Campaigns',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-foreground">
        {Number(row.original.campaign_count).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'event_count',
    header: 'Events',
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-foreground">
        {Number(row.original.event_count).toLocaleString()}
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
];

export default function AdminBenchmarksPage() {
  const { data, isLoading } = useAdminBenchmarks();
  const [filter, setFilter] = useState('');

  const orgs = (data as any[]) ?? [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
          Org Benchmarking
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Compare organizations by donations, donors, campaigns, and events.
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
              <BarChart3 className="h-4 w-4 text-amber-500" />
              Organization Comparison ({orgs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            <DataTable
              columns={columns}
              data={orgs}
              globalFilter={filter}
              onGlobalFilterChange={setFilter}
              pagination={{ pageIndex: 0, pageSize: 25, pageSizeOptions: [10, 25, 50, 100] }}
              loading={isLoading}
              emptyState={
                <div className="flex flex-col items-center gap-2 py-8">
                  <BarChart3 className="h-8 w-8 text-muted-foreground/40" />
                  <p className="text-[13px] text-muted-foreground">No organizations found</p>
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
