'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { Badge } from '@dl/ui/components/ui/badge';
import { FileText } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { useAdminForms } from '@/hooks/useAdminQuery';

const STATUS_VARIANTS: Record<string, 'success' | 'warning' | 'secondary'> = {
  active: 'success',
  draft: 'secondary',
  archived: 'warning',
};

const TYPE_LABELS: Record<string, string> = {
  donation: 'Donation',
  event_registration: 'Event Registration',
  contact: 'Contact',
};

type AdminForm = {
  id: string;
  name: string;
  type: string;
  status: string;
  view_count: number;
  submission_count: number;
  org_name: string;
  created_at: string;
};

const columns: ColumnDef<AdminForm>[] = [
  {
    accessorKey: 'name',
    header: 'Form',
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
    accessorKey: 'type',
    header: 'Type',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'Donation', value: 'donation' },
        { label: 'Event Registration', value: 'event_registration' },
        { label: 'Contact', value: 'contact' },
      ],
    },
    cell: ({ row }) => (
      <Badge variant="outline" size="sm">
        {TYPE_LABELS[row.original.type] ?? row.original.type}
      </Badge>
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
    accessorKey: 'view_count',
    header: 'Views',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-foreground">
        {Number(row.original.view_count).toLocaleString()}
      </span>
    ),
  },
  {
    accessorKey: 'submission_count',
    header: 'Submissions',
    cell: ({ row }) => (
      <span className="text-[13px] tabular-nums text-foreground">
        {Number(row.original.submission_count).toLocaleString()}
      </span>
    ),
  },
  {
    id: 'conversion',
    header: 'Conversion',
    cell: ({ row }) => {
      const views = Number(row.original.view_count) || 0;
      const subs = Number(row.original.submission_count) || 0;
      const rate = views > 0 ? ((subs / views) * 100).toFixed(1) : '0.0';
      return <span className="text-[12px] tabular-nums text-muted-foreground">{rate}%</span>;
    },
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

export default function AdminFormsPage() {
  const [globalFilter, setGlobalFilter] = useState('');
  const { data, isLoading } = useAdminForms({ page: 1, limit: 500 });
  const forms = (data?.data ?? []) as AdminForm[];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Forms</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          {forms.length} forms across all organizations
        </p>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={forms}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 20, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <FileText className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No forms found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
