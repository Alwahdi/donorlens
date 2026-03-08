'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { CreateMatchRequestSheet } from '@/components/matching-gifts/create-match-request-sheet';
import {
  DataTable,
  Button,
  type ColumnDef,
} from '@dl/ui/components/ui';
import { Plus, Building2, Trophy } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { EmptyState } from '@/components/ui/empty-state';
import { cn } from '@dl/ui/lib/utils';
import { formatCurrency, formatDate } from '@/lib/format';
import { containerVariants, itemVariants } from '@/lib/motion';
import {
  useMatchingGiftListQuery,
  useMatchingGiftStatsQuery,
  type MatchingGiftRequest,
} from '@dl/api';

type MatchRequestStatus = 'pending' | 'submitted' | 'approved' | 'denied' | 'received';

const STATUS_CONFIG: Record<
  MatchRequestStatus,
  { label: string; dot: string; badge: string }
> = {
  pending: {
    label: 'Pending',
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  submitted: {
    label: 'Submitted',
    dot: 'bg-blue-500',
    badge: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
  approved: {
    label: 'Approved',
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  denied: {
    label: 'Denied',
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  received: {
    label: 'Received',
    dot: 'bg-green-500',
    badge: 'bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20',
  },
};

export default function MatchingGiftsPage() {
  const router = useRouter();
  const [globalFilter, setGlobalFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const { data: requests = [], isLoading } = useMatchingGiftListQuery({});
  const { data: stats } = useMatchingGiftStatsQuery();

  const columns: ColumnDef<MatchingGiftRequest>[] = useMemo(
    () => [
      {
        accessorKey: 'companyName',
        header: 'Company',
        cell: ({ row }) => (
          <div className="flex items-center gap-2.5 py-0.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-500/10 text-blue-700 dark:text-blue-400">
              <Building2 className="h-3.5 w-3.5" />
            </div>
            <span className="truncate text-[13px] font-semibold text-foreground">
              {row.original.companyName}
            </span>
          </div>
        ),
      },
      {
        id: 'donor',
        accessorFn: (row) =>
          `${row.firstName ?? ''} ${row.lastName ?? ''}`.trim() || row.donorEmail || 'Unknown',
        header: 'Donor',
        cell: ({ row }) => {
          const d = row.original;
          const name = `${d.firstName ?? ''} ${d.lastName ?? ''}`.trim();
          return (
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-[13px] font-medium text-foreground">
                {name || d.donorEmail || 'Unknown'}
              </span>
              {name && d.donorEmail && (
                <span className="truncate text-[11px] text-muted-foreground">{d.donorEmail}</span>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: 'donationAmount',
        header: 'Donation',
        meta: { type: 'currency' as const },
        cell: ({ row }) => (
          <span className="text-[13px] font-semibold tabular-nums text-foreground">
            {row.original.donationAmount != null
              ? formatCurrency(row.original.donationAmount)
              : '--'}
          </span>
        ),
      },
      {
        accessorKey: 'estimatedAmount',
        header: 'Est. Match',
        meta: { type: 'currency' as const },
        cell: ({ row }) => (
          <span className="text-[13px] tabular-nums text-foreground">
            {row.original.estimatedAmount != null
              ? formatCurrency(row.original.estimatedAmount)
              : '--'}
          </span>
        ),
      },
      {
        accessorKey: 'status',
        header: 'Status',
        meta: {
          type: 'enum' as const,
          filterOptions: Object.entries(STATUS_CONFIG).map(([value, { label }]) => ({
            label,
            value,
          })),
        },
        cell: ({ row }) => {
          const cfg =
            STATUS_CONFIG[row.original.status as MatchRequestStatus] ?? STATUS_CONFIG.pending;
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
        accessorKey: 'createdAt',
        header: 'Date',
        meta: { type: 'date' as const },
        cell: ({ row }) => (
          <span className="text-[12px] tabular-nums text-foreground">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
    ],
    []
  );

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
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Matching Gifts
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Track employer matching gift requests and revenue
          </p>
        </div>
        <Button size="sm" onClick={() => setShowCreate(true)}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Request
        </Button>
      </motion.div>

      {/* Stats */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <StatCard
          title="Pending Requests"
          value={stats?.totalPending ?? 0}
          accent="amber"
          delay={0}
        />
        <StatCard
          title="Pending Amount"
          value={formatCurrency(stats?.totalPendingAmount ?? 0)}
          accent="amber"
          delay={0.05}
        />
        <StatCard
          title="Received"
          value={stats?.totalReceived ?? 0}
          accent="emerald"
          delay={0.1}
        />
        <StatCard
          title="Received Amount"
          value={formatCurrency(stats?.totalReceivedAmount ?? 0)}
          accent="emerald"
          delay={0.15}
        />
        <StatCard
          title="Estimated Total"
          value={formatCurrency(stats?.totalEstimatedAmount ?? 0)}
          accent="violet"
          delay={0.2}
        />
        <StatCard
          title="Conversion Rate"
          value={`${(stats?.conversionRate ?? 0).toFixed(1)}%`}
          accent="blue"
          delay={0.25}
        />
      </motion.div>

      {/* Main content: table + sidebar */}
      <motion.div variants={itemVariants} className="grid gap-5 lg:grid-cols-[1fr_300px]">
        {/* Table */}
        <DataTable
          columns={columns}
          data={requests}
          globalFilter={globalFilter}
          onGlobalFilterChange={setGlobalFilter}
          onRowClick={(r) => router.push(`/dashboard/matching-gifts/${r.id}`)}
          pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20, 50] }}
          loading={isLoading}
          emptyState={
            <EmptyState
              icon={Building2}
              title="No matching gift requests"
              description="When donors submit matching gift requests from their employers, they will appear here"
            />
          }
          density="normal"
        />

        {/* Top Companies sidebar */}
        <div className="space-y-4">
          <div className="rounded-lg border border-border/60 bg-card p-4">
            <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Top Companies
            </p>
            {stats?.topCompanies && stats.topCompanies.length > 0 ? (
              <div className="space-y-3">
                {stats.topCompanies.map((company, idx) => (
                  <div key={company.companyName} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[12px]">
                      <span className="flex items-center gap-2 font-medium text-foreground">
                        <span
                          className={cn(
                            'flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[9px] font-bold',
                            idx === 0
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                              : 'bg-muted text-muted-foreground'
                          )}
                        >
                          {idx === 0 ? <Trophy className="h-2.5 w-2.5" /> : idx + 1}
                        </span>
                        <span className="truncate max-w-[140px]">{company.companyName}</span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">
                        {formatCurrency(company.totalReceived)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pl-7 text-[11px] text-muted-foreground">
                      <span>
                        {company.requestCount} request{company.requestCount !== 1 ? 's' : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[12px] text-muted-foreground">
                No company data available yet
              </p>
            )}
          </div>

          {/* Status breakdown */}
          <div className="rounded-lg border border-border/60 bg-card p-4">
            <p className="mb-3 text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              By Status
            </p>
            <div className="space-y-2.5">
              {(Object.entries(STATUS_CONFIG) as [MatchRequestStatus, (typeof STATUS_CONFIG)[MatchRequestStatus]][]).map(
                ([key, cfg]) => {
                  const count = requests.filter((r) => r.status === key).length;
                  const pct = requests.length > 0 ? (count / requests.length) * 100 : 0;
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
                }
              )}
            </div>
          </div>
        </div>
      </motion.div>

      <CreateMatchRequestSheet open={showCreate} onClose={() => setShowCreate(false)} />
    </motion.div>
  );
}
