'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { Building2, ExternalLink } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAdminOrganizations } from '@/hooks/useAdminQuery';
import type { AdminOrganization } from '@/api/admin';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'destructive' | 'secondary'> = {
  verified: 'success',
  pending: 'warning',
  suspended: 'destructive',
  unverified: 'secondary',
  rejected: 'destructive',
};

const columns: ColumnDef<AdminOrganization>[] = [
  {
    id: 'name',
    accessorKey: 'name',
    header: 'Organization',
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <Building2 className="h-4 w-4 text-muted-foreground shrink-0" />
        <span className="text-[13px] font-medium text-foreground">{row.original.name}</span>
      </div>
    ),
  },
  {
    accessorKey: 'verificationStatus',
    header: 'Status',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'Verified', value: 'verified' },
        { label: 'Pending', value: 'pending' },
        { label: 'Suspended', value: 'suspended' },
        { label: 'Unverified', value: 'unverified' },
        { label: 'Rejected', value: 'rejected' },
      ],
    },
    cell: ({ row }) => (
      <Badge variant={STATUS_VARIANTS[row.original.verificationStatus] ?? 'secondary'} size="sm">
        {row.original.verificationStatus}
      </Badge>
    ),
  },
  {
    accessorKey: 'memberCount',
    header: 'Members',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-muted-foreground">
        {row.original.memberCount}
      </span>
    ),
  },
  {
    accessorKey: 'totalDonations',
    header: 'Donations',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-muted-foreground">
        {row.original.totalDonations}
      </span>
    ),
  },
  {
    accessorKey: 'donationVolume',
    header: 'Volume',
    meta: { type: 'currency' as const },
    cell: ({ row }) => (
      <span className="text-[13px] font-medium tabular-nums text-foreground">
        {formatCurrency(Number(row.original.donationVolume))}
      </span>
    ),
  },
  {
    accessorKey: 'stripeConnected',
    header: 'Stripe',
    cell: ({ row }) => (
      <Badge variant={row.original.stripeConnected ? 'success' : 'secondary'} size="sm">
        {row.original.stripeConnected ? 'Connected' : 'Not connected'}
      </Badge>
    ),
  },
  {
    accessorKey: 'createdAt',
    header: 'Created',
    meta: { type: 'date' as const },
    cell: ({ row }) => (
      <span className="text-[12px] tabular-nums text-muted-foreground">
        {new Date(row.original.createdAt).toLocaleDateString()}
      </span>
    ),
  },
];

export default function AdminOrganizationsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');

  const { data: res, isLoading } = useAdminOrganizations({ page: 1, limit: 500 });
  const orgs = res?.data ?? [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Organizations
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{orgs.length} organizations</p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={orgs}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          onRowClick={(org) => router.push(`/admin/organizations/${org.id}`)}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <Building2 className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No organizations found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
