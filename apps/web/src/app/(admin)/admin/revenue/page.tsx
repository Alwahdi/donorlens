'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { DataTable, type ColumnDef } from '@dl/ui/components/ui';
import { AreaChart } from '@dl/ui/components/ui/chart';
import { DollarSign, TrendingUp, CreditCard, Building2, AlertCircle } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatCurrency } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useAdminRevenue } from '@/hooks/useAdminQuery';

const SUBSCRIPTION_COLORS: Record<string, { dot: string; badge: string }> = {
  active: {
    dot: 'bg-emerald-500',
    badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  past_due: {
    dot: 'bg-amber-500',
    badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  canceled: {
    dot: 'bg-red-500',
    badge: 'bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/20',
  },
  trialing: {
    dot: 'bg-sky-500',
    badge: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
};

function getSubColor(status: string) {
  return (
    SUBSCRIPTION_COLORS[status] ?? {
      dot: 'bg-slate-400',
      badge: 'bg-slate-500/10 text-slate-600 border-slate-500/20',
    }
  );
}

export default function AdminRevenuePage() {
  const [topOrgFilter, setTopOrgFilter] = useState('');
  const { data, isLoading } = useAdminRevenue();

  const monthlyRevenue = data?.monthlyRevenue ?? [];
  const subscriptions = data?.subscriptions ?? [];
  const topOrganizations = data?.topOrganizations ?? [];

  const totalDonationVolume = monthlyRevenue.reduce(
    (sum: number, m: any) => sum + (m.donation_volume ?? 0),
    0
  );
  const totalPlatformFees = monthlyRevenue.reduce(
    (sum: number, m: any) => sum + (m.platform_fees ?? 0),
    0
  );
  const totalDonationCount = monthlyRevenue.reduce(
    (sum: number, m: any) => sum + (m.donation_count ?? 0),
    0
  );
  const totalActiveSubs = subscriptions.reduce(
    (sum: number, s: any) => (s.status === 'active' ? sum + (s.count ?? 0) : sum),
    0
  );

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Page header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Revenue</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Platform revenue and donation metrics
          </p>
        </div>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVariants}>
        {isLoading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-24 agent-shimmer rounded-lg border border-border/40" />
            ))}
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              title="Total Donation Volume"
              value={formatCurrency(totalDonationVolume)}
              icon={DollarSign}
              delay={0}
            />
            <StatCard
              title="Platform Fees"
              value={formatCurrency(totalPlatformFees)}
              icon={TrendingUp}
              delay={0.05}
            />
            <StatCard
              title="Total Donations"
              value={totalDonationCount}
              icon={CreditCard}
              delay={0.1}
            />
            <StatCard
              title="Active Subscriptions"
              value={totalActiveSubs}
              icon={Building2}
              delay={0.15}
            />
          </div>
        )}
      </motion.div>

      {/* Monthly Revenue Chart */}
      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Monthly Revenue</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="h-64 agent-shimmer rounded-md" />
            ) : monthlyRevenue.length === 0 ? (
              <div className="flex h-64 items-center justify-center">
                <div className="text-center">
                  <AlertCircle className="mx-auto mb-2 h-6 w-6 text-muted-foreground/40" />
                  <p className="text-[12px] text-muted-foreground">No revenue data yet</p>
                </div>
              </div>
            ) : (
              <AreaChart
                data={monthlyRevenue.map((m: any) => ({
                  date: m.month,
                  'Donation Volume': m.donation_volume ?? 0,
                  'Platform Fees': m.platform_fees ?? 0,
                }))}
                xAxisKey="date"
                areas={[
                  {
                    dataKey: 'Donation Volume',
                    name: 'Donation Volume',
                    color: 'hsl(213 65% 55%)',
                  },
                  { dataKey: 'Platform Fees', name: 'Platform Fees', color: 'hsl(160 60% 45%)' },
                ]}
                height={280}
                showGrid
                showLegend
                formatter={(value: number) => `$${Intl.NumberFormat('en-US').format(value)}`}
              />
            )}
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants} className="grid gap-4 lg:grid-cols-2">
        {/* Top Organizations */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Top Organizations by Volume</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-2">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="h-10 agent-shimmer rounded" />
                ))}
              </div>
            ) : topOrganizations.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-muted-foreground">No data yet</p>
            ) : (
              <DataTable
                columns={
                  [
                    {
                      id: 'rank',
                      header: '#',
                      cell: ({ row }) => (
                        <span className="w-4 text-[11px] font-bold tabular-nums text-muted-foreground">
                          {row.index + 1}
                        </span>
                      ),
                    },
                    {
                      accessorKey: 'name',
                      header: 'Organization',
                      cell: ({ row }) => (
                        <span className="text-[12px] font-medium text-foreground truncate">
                          {row.original.name}
                        </span>
                      ),
                    },
                    {
                      accessorKey: 'donation_count',
                      header: 'Donations',
                      cell: ({ row }) => (
                        <span className="text-[12px] tabular-nums text-muted-foreground">
                          {(row.original.donation_count ?? 0).toLocaleString()}
                        </span>
                      ),
                    },
                    {
                      accessorKey: 'donation_volume',
                      header: 'Volume',
                      meta: { type: 'currency' as const },
                      cell: ({ row }) => (
                        <span className="text-[12px] font-semibold tabular-nums text-foreground">
                          {formatCurrency(row.original.donation_volume ?? 0)}
                        </span>
                      ),
                    },
                  ] as ColumnDef<any>[]
                }
                data={topOrganizations}
                globalFilter={topOrgFilter}
                onGlobalFilterChange={setTopOrgFilter}
                pagination={{ pageIndex: 0, pageSize: 10, pageSizeOptions: [10, 20] }}
                density="normal"
              />
            )}
          </CardContent>
        </Card>

        {/* Subscription Status */}
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Subscription Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {isLoading ? (
              <div className="space-y-3">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="h-12 agent-shimmer rounded" />
                ))}
              </div>
            ) : subscriptions.length === 0 ? (
              <p className="py-8 text-center text-[12px] text-muted-foreground">
                No subscriptions yet
              </p>
            ) : (
              <div className="space-y-3">
                {subscriptions.map((sub: any) => {
                  const cfg = getSubColor(sub.status);
                  const total = subscriptions.reduce((s: number, x: any) => s + (x.count ?? 0), 0);
                  const pct = total > 0 ? ((sub.count ?? 0) / total) * 100 : 0;
                  return (
                    <div key={sub.status} className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className={cn('h-2 w-2 rounded-full', cfg.dot)} />
                          <span className="text-[12px] font-medium capitalize text-foreground">
                            {sub.status.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[22px] font-semibold tabular-nums text-foreground">
                            {sub.count ?? 0}
                          </span>
                          <span className="text-[11px] text-muted-foreground">
                            ({pct.toFixed(0)}%)
                          </span>
                        </div>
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
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
