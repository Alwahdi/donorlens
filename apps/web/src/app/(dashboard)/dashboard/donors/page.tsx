'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  DataTable,
  Button,
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
  type ActionDef,
  type BulkActionDef,
  type ColumnDef,
} from '@dl/ui/components/ui';
import {
  Plus,
  Eye,
  Pencil,
  Trash2,
  Mail,
  Users,
  Download,
  DollarSign,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/empty-state';
import { StatCard } from '@/components/ui/stat-card';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import { cn } from '@dl/ui/lib/utils';
import { AddDonorSheet } from '@/components/donors/add-donor-sheet';
import { DonorDetailPanel } from '@/components/donors/donor-detail-panel';
import { useDonorListQuery, useDonorMutations, type Donor } from '@dl/api';
import { usePermissions } from '@/hooks/usePermissions';
import { Permission } from '@/lib/permissions';

const STATUS_CONFIG: Record<string, { label: string; dot: string; badge: string }> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  lapsed: {
    label: 'Lapsed',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  prospect: {
    label: 'Prospect',
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  inactive: {
    label: 'Inactive',
    dot: 'bg-slate-400',
    badge: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

function getInitials(first?: string | null, last?: string | null, email?: string | null): string {
  if (first || last) {
    return `${(first ?? '')[0] ?? ''}${(last ?? '')[0] ?? ''}`.toUpperCase();
  }
  return (email ?? '?')[0]!.toUpperCase();
}

const AVATAR_COLORS = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'bg-rose-500/10 text-rose-700 dark:text-rose-400',
];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length]!;
}

export default function DonorsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [addDonorOpen, setAddDonorOpen] = useState(false);
  const [editDonor, setEditDonor] = useState<Donor | null>(null);
  const [peekDonor, setPeekDonor] = useState<Donor | null>(null);
  const [tab, setTab] = useState('overview');

  const { data: donors = [], isLoading } = useDonorListQuery({ limit: 100 });
  const { remove } = useDonorMutations();
  const { can } = usePermissions();
  const canCreate = can(Permission.CONTACT_CREATE);
  const canDelete = can(Permission.CONTACT_DELETE);

  const stats = useMemo(() => {
    const active = donors.filter((d) => d.donorStatus === 'active');
    const lapsed = donors.filter((d) => d.donorStatus === 'lapsed');
    const totalGiven = donors.reduce((s, d) => s + Number(d.totalGiven ?? 0), 0);
    const avgGift =
      active.length > 0 ? active.reduce((s, d) => s + Number(d.totalGiven ?? 0), 0) / active.length : 0;
    return {
      total: donors.length,
      active: active.length,
      lapsed: lapsed.length,
      totalGiven,
      avgGift,
    };
  }, [donors]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { active: 0, lapsed: 0, prospect: 0, inactive: 0 };
    for (const d of donors) {
      const s = d.donorStatus ?? 'inactive';
      counts[s] = (counts[s] ?? 0) + 1;
    }
    return counts;
  }, [donors]);

  const rowActions: ActionDef<Donor>[] = [
    {
      id: 'view',
      label: 'View Details',
      icon: Eye,
      onAction: (d) => router.push(`/dashboard/donors/${d.id}`),
    },
    {
      id: 'edit',
      label: 'Edit Donor',
      icon: Pencil,
      onAction: (d) => setEditDonor(d),
    },
    {
      id: 'email',
      label: 'Send Email',
      icon: Mail,
      onAction: (d) => {
        toast.info(`Sending email to ${d.email}`);
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete',
            label: 'Delete Donor',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: (d: Donor) =>
              remove.mutate(d.id, {
                onSuccess: () => toast.success(`${d.firstName} ${d.lastName} deleted`),
                onError: () => toast.error('Failed to delete donor'),
              }),
          },
        ]
      : []),
  ];

  const bulkActions: BulkActionDef<Donor>[] = [
    {
      id: 'export',
      label: 'Export Selected',
      icon: Download,
      onAction: (rows) => {
        const headers = ['First Name', 'Last Name', 'Email', 'Phone', 'Status', 'Total Given'];
        const csvRows = rows.map(r =>
          [r.firstName, r.lastName, r.email, r.phone, r.donorStatus, r.totalGiven].join(',')
        );
        const csv = [headers.join(','), ...csvRows].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `donors-export-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast.success(`Exported ${rows.length} donors`);
      },
    },
    {
      id: 'email-all',
      label: 'Email All',
      icon: Mail,
      onAction: (rows) => {
        const emails = rows.map(r => r.email).filter(Boolean).join(',');
        if (!emails) {
          toast.error('No email addresses found for selected donors');
          return;
        }
        window.open(`mailto:${emails}`);
      },
    },
    ...(canDelete
      ? [
          {
            id: 'delete-all',
            label: 'Delete Selected',
            icon: Trash2,
            variant: 'destructive' as const,
            onAction: (rows: Donor[]) => {
              if (!window.confirm(`Delete ${rows.length} donors? This action cannot be undone.`)) return;
              rows.forEach((d) => remove.mutate(d.id));
              toast.success(`Deleting ${rows.length} donors`);
            },
          },
        ]
      : []),
  ];

  const columns: ColumnDef<Donor>[] = [
    {
      id: 'name',
      accessorFn: (row) => `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim(),
      header: 'Name',
      cell: ({ row }) => {
        const d = row.original;
        const fullName =
          `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim() || (d.email ?? 'Unknown');
        const initials = getInitials(d.firstName, d.lastName, d.email);
        const colorCls = getAvatarColor(fullName);
        return (
          <div className="flex items-center gap-3 py-0.5">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold',
                colorCls
              )}
            >
              {initials}
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-semibold text-foreground">{fullName}</span>
              {d.email && (
                <span className="truncate text-[11px] text-muted-foreground">{d.email}</span>
              )}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'donorStatus',
      header: 'Status',
      meta: {
        type: 'enum' as const,
        filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({
          label,
          value,
        })),
      },
      cell: ({ row }) => {
        const cfg = STATUS_CONFIG[row.original.donorStatus] ?? STATUS_CONFIG.prospect!;
        return (
          <span
            className={cn(
              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-medium',
              cfg.badge
            )}
          >
            <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
            {cfg.label}
          </span>
        );
      },
    },
    {
      accessorKey: 'totalGiven',
      header: 'Total Given',
      meta: { type: 'currency' as const },
      cell: ({ row }) => {
        const { totalGiven, totalGifts } = row.original;
        return (
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-semibold tabular-nums text-foreground">
              {formatCurrency(Number(totalGiven ?? 0))}
            </span>
            {(totalGifts ?? 0) > 0 && (
              <span className="text-[11px] text-muted-foreground">
                ({totalGifts} {totalGifts === 1 ? 'gift' : 'gifts'})
              </span>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: 'lastGiftDate',
      header: 'Last Gift',
      meta: { type: 'date' as const },
      cell: ({ row }) => (
        <span className="text-[12px] tabular-nums text-foreground">
          {row.original.lastGiftDate ? formatDate(row.original.lastGiftDate) : '—'}
        </span>
      ),
    },
    {
      accessorKey: 'phone',
      header: 'Phone',
      cell: ({ row }) => (
        <span className="text-[12px] text-muted-foreground">
          {row.original.phone ?? '—'}
        </span>
      ),
    },
  ];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Donors</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            {stats.total.toLocaleString()} donors · {formatCurrency(stats.totalGiven)} total giving
          </p>
        </div>
        {canCreate && (
          <Button size="sm" onClick={() => setAddDonorOpen(true)}>
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Add Donor
          </Button>
        )}
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants}>
        <Tabs value={tab} onValueChange={setTab}>
          <TabsList variant="underline" className="w-full justify-start">
            <TabsTrigger value="overview" variant="underline">
              Overview
            </TabsTrigger>
            <TabsTrigger value="donors" variant="underline">
              All Donors
            </TabsTrigger>
          </TabsList>

          {/* Overview */}
          <TabsContent value="overview" className="space-y-5">
            <div className="grid gap-3 sm:grid-cols-4">
              <StatCard title="Total Donors" value={stats.total} icon={Users} delay={0} />
              <StatCard
                title="Active Donors"
                value={stats.active}
                icon={UserCheck}
                delay={0.05}
              />
              <StatCard
                title="Total Given"
                value={formatCurrency(stats.totalGiven)}
                icon={DollarSign}
                delay={0.1}
              />
              <StatCard
                title="Avg Gift (Active)"
                value={formatCurrency(stats.avgGift)}
                icon={TrendingUp}
                delay={0.15}
              />
            </div>

            {/* Status breakdown */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-border/60 bg-card p-4">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  By Status
                </p>
                <div className="space-y-3">
                  {Object.entries(STATUS_CONFIG).map(([key, cfg]) => {
                    const count = statusCounts[key] ?? 0;
                    const pct = stats.total > 0 ? (count / stats.total) * 100 : 0;
                    return (
                      <div key={key} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="flex items-center gap-1.5 font-medium text-foreground">
                            <span className={cn('h-2 w-2 rounded-full', cfg.dot)} />
                            {cfg.label}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {count} <span className="text-[11px]">({pct.toFixed(0)}%)</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={cn('h-full rounded-full transition-all', cfg.dot)}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-lg border border-border/60 bg-card p-4">
                <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  At a Glance
                </p>
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                    <span className="text-[12px] text-muted-foreground">Retention rate</span>
                    <span className="text-[13px] font-semibold tabular-nums text-foreground">
                      {stats.total > 0 ? ((stats.active / stats.total) * 100).toFixed(0) : 0}%
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                    <span className="text-[12px] text-muted-foreground">Lapsed donors</span>
                    <span className="text-[13px] font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {stats.lapsed}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                    <span className="text-[12px] text-muted-foreground">Revenue per donor</span>
                    <span className="text-[13px] font-semibold tabular-nums text-foreground">
                      {formatCurrency(stats.total > 0 ? stats.totalGiven / stats.total : 0)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between rounded-md bg-muted/50 px-3 py-2.5">
                    <span className="text-[12px] text-muted-foreground">Prospects</span>
                    <span className="text-[13px] font-semibold tabular-nums text-sky-600 dark:text-sky-400">
                      {statusCounts.prospect ?? 0}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>

          {/* All Donors */}
          <TabsContent value="donors">
            <DataTable
              columns={columns}
              data={donors}
              globalFilter={globalFilter}
              onGlobalFilterChange={setGlobalFilter}
              enableRowSelection
              actions={rowActions}
              bulkActions={bulkActions}
              enableContextMenu
              pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
              onRowClick={(d) => setPeekDonor(d)}
              loading={isLoading}
              emptyState={
                <EmptyState
                  icon={Users}
                  title="No donors yet"
                  description="Add your first donor to get started"
                  action={
                    <Button size="sm" onClick={() => setAddDonorOpen(true)}>
                      <Plus className="mr-1.5 h-3.5 w-3.5" />
                      Add Donor
                    </Button>
                  }
                />
              }
              density="normal"
            />
          </TabsContent>
        </Tabs>
      </motion.div>

      <AddDonorSheet open={addDonorOpen} onClose={() => setAddDonorOpen(false)} />

      <AddDonorSheet
        open={!!editDonor}
        onClose={() => setEditDonor(null)}
        donor={editDonor ?? undefined}
      />

      <DonorDetailPanel
        donor={
          peekDonor
            ? {
                id: peekDonor.id,
                firstName: peekDonor.firstName ?? '',
                lastName: peekDonor.lastName ?? '',
                email: peekDonor.email ?? undefined,
                phone: peekDonor.phone ?? undefined,
                donorStatus: peekDonor.donorStatus as any,
                totalGiven: Number(peekDonor.totalGiven ?? 0),
                totalGifts: Number(peekDonor.totalGifts ?? 0),
                lastGiftDate: peekDonor.lastGiftDate ?? undefined,
                tags: peekDonor.tags,
              }
            : null
        }
        open={!!peekDonor}
        onClose={() => setPeekDonor(null)}
        onEdit={(d) => {
          setPeekDonor(null);
          const full = donors.find((x) => x.id === d.id);
          if (full) setEditDonor(full);
        }}
        onDelete={(d) => {
          setPeekDonor(null);
          remove.mutate(d.id, {
            onSuccess: () => toast.success(`${d.firstName} ${d.lastName} deleted`),
            onError: () => toast.error('Failed to delete donor'),
          });
        }}
      />
    </motion.div>
  );
}
