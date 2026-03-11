'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, Button, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { DollarSign, Download } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminDonations } from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount);
}

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  completed: 'success',
  pending: 'warning',
  failed: 'destructive',
  refunded: 'secondary',
};

type AdminDonation = {
  id: string;
  created_at: string;
  date: string;
  donor_name: string;
  donor_email: string;
  org_name: string;
  organization_id: string;
  amount: number;
  status: string;
  payment_method: string;
  stripe_payment_id: string | null;
};

const columns: ColumnDef<AdminDonation>[] = [
  {
    id: 'date',
    accessorFn: (row) => row.created_at || row.date,
    header: 'Date',
    meta: { type: 'date' as const },
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.created_at || row.original.date)}
      </span>
    ),
  },
  {
    id: 'donor',
    accessorKey: 'donor_name',
    header: 'Donor',
    cell: ({ row }) => (
      <div>
        <span className="text-[13px] font-medium text-foreground">{row.original.donor_name}</span>
        {row.original.donor_email && (
          <p className="text-[11px] text-muted-foreground">{row.original.donor_email}</p>
        )}
      </div>
    ),
  },
  {
    accessorKey: 'org_name',
    header: 'Organization',
    cell: ({ row }) => <span className="text-[13px] text-foreground">{row.original.org_name}</span>,
  },
  {
    accessorKey: 'amount',
    header: 'Amount',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <span className="text-[13px] font-medium tabular-nums text-foreground">
        {formatCurrency(Number(row.original.amount))}
      </span>
    ),
  },
  {
    accessorKey: 'status',
    header: 'Status',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'Completed', value: 'completed' },
        { label: 'Pending', value: 'pending' },
        { label: 'Failed', value: 'failed' },
        { label: 'Refunded', value: 'refunded' },
      ],
    },
    cell: ({ row }) => (
      <Badge variant={STATUS_VARIANTS[row.original.status] ?? 'secondary'} size="sm">
        {row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: 'payment_method',
    header: 'Method',
    cell: ({ row }) => (
      <span className="text-[12px] capitalize text-muted-foreground">
        {row.original.payment_method || '-'}
      </span>
    ),
  },
];

export default function AdminDonationsPage() {
  const [globalFilter, setGlobalFilter] = useState('');

  const { data, isLoading } = useAdminDonations({ page: 1, limit: 500 });
  const donations = (data?.data ?? []) as AdminDonation[];

  function exportCsv() {
    if (!donations.length) return;
    const headers = [
      'Date',
      'Donor',
      'Email',
      'Organization',
      'Amount',
      'Status',
      'Payment Method',
    ];
    const rows = donations.map((d) => [
      d.created_at || d.date,
      d.donor_name,
      d.donor_email,
      d.org_name,
      d.amount,
      d.status,
      d.payment_method,
    ]);
    const csv = [headers, ...rows]
      .map((r) => r.map((c: any) => `"${c ?? ''}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `donations-export-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Donations</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {donations.length} total donations
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={exportCsv} disabled={!donations.length}>
          <Download className="mr-1.5 h-3.5 w-3.5" />
          Export CSV
        </Button>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={donations}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <DollarSign className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No donations found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
