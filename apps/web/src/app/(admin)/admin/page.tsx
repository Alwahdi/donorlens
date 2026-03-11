'use client';

export const dynamic = 'force-dynamic';

import { motion } from 'framer-motion';
import { containerVariants, itemVariants } from '@/lib/motion';
import { StatCard } from '@/components/ui/stat-card';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { Badge } from '@dl/ui/components/ui/badge';
import { AreaChart } from '@dl/ui/components/ui/chart';
import { Building2, Users, DollarSign, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useAdminStats, useAdminRevenue } from '@/hooks/useAdminQuery';
import Link from 'next/link';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function KpiSkeleton() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {[...Array(4)].map((_, i) => (
        <div key={i} className="h-24 rounded-lg border border-border/40 agent-shimmer" />
      ))}
    </div>
  );
}

export default function AdminOverviewPage() {
  const { data: statsRes, isLoading: statsLoading } = useAdminStats();
  const { data: revenueRes, isLoading: revenueLoading } = useAdminRevenue();
  const stats = statsRes as Record<string, any> | undefined;
  const revenue = revenueRes as Record<string, any> | undefined;

  return (
    <motion.div
      className="space-y-6"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
          Platform Overview
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Monitor your entire DonorLens platform
        </p>
      </motion.div>

      {statsLoading ? (
        <KpiSkeleton />
      ) : (
        <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            title="Organizations"
            value={stats?.totalOrganizations ?? 0}
            icon={Building2}
            subtitle={`${stats?.activeOrganizations ?? 0} active`}
            delay={0}
          />
          <StatCard title="Total Users" value={stats?.totalUsers ?? 0} icon={Users} delay={0.06} />
          <StatCard
            title="MTD Donations"
            value={formatCurrency(stats?.donationVolume ?? 0)}
            icon={DollarSign}
            subtitle={`${stats?.totalDonations ?? 0} transactions`}
            delay={0.12}
          />
          <StatCard
            title="Platform Fees (MTD)"
            value={formatCurrency(stats?.platformFees ?? 0)}
            icon={DollarSign}
            subtitle="2.9% of donation volume"
            delay={0.18}
          />
        </motion.div>
      )}

      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <Link href="/admin/verifications">
          <Card className="border-border/70 shadow-none hover:border-amber-500/40 transition-colors cursor-pointer">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-500/10">
                <ShieldCheck className="h-5 w-5 text-amber-500" />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-medium text-foreground">Pending Verifications</p>
                <p className="text-[22px] font-semibold text-amber-500">
                  {stats?.pendingVerifications ?? 0}
                </p>
              </div>
              <Badge variant="warning" size="sm">
                Review
              </Badge>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/organizations?status=suspended">
          <Card className="border-border/70 shadow-none hover:border-destructive/40 transition-colors cursor-pointer">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-destructive/10">
                <AlertTriangle className="h-5 w-5 text-destructive" />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-medium text-foreground">Suspended Orgs</p>
                <p className="text-[22px] font-semibold text-destructive">
                  {stats?.totalOrganizations != null && stats?.activeOrganizations != null
                    ? stats.totalOrganizations - stats.activeOrganizations
                    : 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/admin/organizations?status=pending">
          <Card className="border-border/70 shadow-none hover:border-primary/40 transition-colors cursor-pointer">
            <CardContent className="flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <Building2 className="h-5 w-5 text-primary" />
              </div>
              <div className="flex-1">
                <p className="text-[13px] font-medium text-foreground">Pending Orgs</p>
                <p className="text-[22px] font-semibold text-primary">
                  {stats?.pendingVerifications ?? 0}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card className="border-border/70 shadow-none">
          <CardHeader className="pb-3">
            <CardTitle className="text-[13px] font-semibold">Monthly Donation Volume</CardTitle>
          </CardHeader>
          <CardContent className="pt-0">
            {revenueLoading ? (
              <div className="h-64 rounded-lg agent-shimmer" />
            ) : (
              <AreaChart
                data={(revenue?.monthlyRevenue ?? []).map((r: any) => ({
                  month: new Date(r.month).toLocaleDateString('en-US', {
                    month: 'short',
                    year: '2-digit',
                  }),
                  Volume: Number(r.donationVolume ?? r.donation_volume ?? 0),
                  Fees: Number(r.platformFees ?? r.platform_fees ?? 0),
                }))}
                xAxisKey="month"
                areas={[
                  { dataKey: 'Volume', name: 'Donation Volume', color: 'hsl(213 65% 55%)' },
                  { dataKey: 'Fees', name: 'Platform Fees', color: 'hsl(35 90% 55%)' },
                ]}
                height={256}
                showGrid
                showLegend
                formatter={(value: number) => `$${Intl.NumberFormat('en-US').format(value)}`}
              />
            )}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
}
