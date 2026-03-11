'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { ScrollText, Shield, UserCog, Building2, CreditCard, Settings } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAdminAuditLogs } from '@/hooks/useAdminQuery';

const ACTION_CONFIG: Record<string, { label: string; color: string }> = {
  create: {
    label: 'Create',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  update: {
    label: 'Update',
    color: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  delete: {
    label: 'Delete',
    color: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  read: {
    label: 'Read',
    color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  grant_admin: {
    label: 'Grant Admin',
    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  revoke_admin: {
    label: 'Revoke Admin',
    color: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  suspend: {
    label: 'Suspend',
    color: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  unsuspend: {
    label: 'Unsuspend',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  approve: {
    label: 'Approve',
    color: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  reject: {
    label: 'Reject',
    color: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
};

const TARGET_ICONS: Record<string, typeof Shield> = {
  user: UserCog,
  organization: Building2,
  payment: CreditCard,
  verification: Shield,
  system: Settings,
};

function getActionConfig(action: string) {
  return (
    ACTION_CONFIG[action] ?? {
      label: action,
      color: 'bg-muted text-muted-foreground border-border',
    }
  );
}

type AuditLog = {
  id: string;
  adminEmail: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Record<string, unknown> | null;
  createdAt: string;
};

const columns: ColumnDef<AuditLog>[] = [
  {
    accessorKey: 'adminEmail',
    header: 'Admin',
    cell: ({ row }) => (
      <span className="text-[12px] font-medium text-foreground">{row.original.adminEmail}</span>
    ),
  },
  {
    accessorKey: 'action',
    header: 'Action',
    meta: {
      type: 'enum' as const,
      filterOptions: Object.entries(ACTION_CONFIG).map(([value, { label }]) => ({ label, value })),
    },
    cell: ({ row }) => {
      const cfg = getActionConfig(row.original.action);
      return (
        <span
          className={cn(
            'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[11px] font-medium',
            cfg.color
          )}
        >
          {cfg.label}
        </span>
      );
    },
  },
  {
    accessorKey: 'targetType',
    header: 'Target',
    meta: {
      type: 'enum' as const,
      filterOptions: [
        { label: 'User', value: 'user' },
        { label: 'Organization', value: 'organization' },
        { label: 'Payment', value: 'payment' },
        { label: 'Verification', value: 'verification' },
        { label: 'System', value: 'system' },
      ],
    },
    cell: ({ row }) => {
      const TargetIcon = TARGET_ICONS[row.original.targetType] ?? Settings;
      return (
        <div className="flex items-center gap-1.5">
          <TargetIcon className="h-3 w-3 text-muted-foreground" />
          <span className="text-[12px] capitalize text-muted-foreground">
            {row.original.targetType}
          </span>
        </div>
      );
    },
  },
  {
    accessorKey: 'targetId',
    header: 'Target ID',
    cell: ({ row }) => (
      <span className="font-mono text-[11px] text-muted-foreground">
        {row.original.targetId ? `${row.original.targetId.slice(0, 8)}...` : '--'}
      </span>
    ),
  },
  {
    id: 'details',
    accessorFn: (row) => (row.details ? JSON.stringify(row.details) : ''),
    header: 'Details',
    cell: ({ row }) =>
      row.original.details && Object.keys(row.original.details).length > 0 ? (
        <span className="text-[11px] text-muted-foreground max-w-[200px] truncate block">
          {JSON.stringify(row.original.details)}
        </span>
      ) : (
        <span className="text-[11px] text-muted-foreground/50">--</span>
      ),
  },
  {
    accessorKey: 'createdAt',
    header: 'Timestamp',
    meta: { type: 'date' as const },
    cell: ({ row }) => (
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {formatRelativeDate(row.original.createdAt)}
      </span>
    ),
  },
];

export default function AdminAuditPage() {
  const [globalFilter, setGlobalFilter] = useState('');

  const { data, isLoading } = useAdminAuditLogs({ page: 1, limit: 500 });
  const logs = (data?.data ?? []) as AuditLog[];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Audit Logs</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">{logs.length} entries</p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants}>
        <DataTable
          columns={columns}
          data={logs}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          pagination={{ pageIndex: 0, pageSize: 50, pageSizeOptions: [20, 50, 100] }}
          loading={isLoading}
          emptyState={
            <div className="flex flex-col items-center gap-2 py-8">
              <ScrollText className="h-8 w-8 text-muted-foreground/40" />
              <p className="text-[13px] text-muted-foreground">No audit logs found</p>
            </div>
          }
          density="normal"
        />
      </motion.div>
    </motion.div>
  );
}
