'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Users } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAdminContacts } from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const DONOR_STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  active: 'success',
  lapsed: 'warning',
  new: 'secondary',
  prospect: 'secondary',
};

type AdminContact = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  org_name: string;
  donor_status: string | null;
  total_given: number;
  total_gifts: number;
};

const columns: ColumnDef<AdminContact>[] = [
  {
    id: 'name',
    accessorFn: (row) => [row.first_name, row.last_name].filter(Boolean).join(' ') || '-',
    header: 'Name',
    cell: ({ row }) => (
      <span className="text-[13px] font-medium text-foreground">
        {[row.original.first_name, row.original.last_name].filter(Boolean).join(' ') || '-'}
      </span>
    ),
  },
  {
    accessorKey: 'email',
    header: 'Email',
    cell: ({ row }) => (
      <span className="text-[13px] text-foreground">{row.original.email || '-'}</span>
    ),
  },
  {
    accessorKey: 'org_name',
    header: 'Organization',
    cell: ({ row }) => <span className="text-[13px] text-foreground">{row.original.org_name}</span>,
  },
  {
    accessorKey: 'donor_status',
    header: 'Donor Status',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'Active', value: 'active' },
        { label: 'Lapsed', value: 'lapsed' },
        { label: 'New', value: 'new' },
        { label: 'Prospect', value: 'prospect' },
      ],
    },
    cell: ({ row }) => {
      const status = row.original.donor_status;
      return status ? (
        <Badge variant={DONOR_STATUS_VARIANTS[status] ?? 'secondary'} size="sm">
          {status}
        </Badge>
      ) : (
        <span className="text-[12px] text-muted-foreground">-</span>
      );
    },
  },
  {
    accessorKey: 'total_given',
    header: 'Total Given',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <span className="text-[13px] font-medium tabular-nums text-foreground">
        {formatCurrency(Number(row.original.total_given || 0))}
      </span>
    ),
  },
  {
    accessorKey: 'total_gifts',
    header: 'Gifts',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-muted-foreground">
        {Number(row.original.total_gifts || 0)}
      </span>
    ),
  },
];

export default function AdminContactsPage() {
  const [globalFilter, setGlobalFilter] = useState('');

  const { data, isLoading } = useAdminContacts({ page: 1, limit: 500 });
  const contacts = (data?.data ?? []) as AdminContact[];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Contacts</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">{contacts.length} total contacts</p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={contacts}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Users className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No contacts found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
