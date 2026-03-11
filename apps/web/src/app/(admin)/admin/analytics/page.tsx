'use client';

export const dynamic = 'force-dynamic';

import { motion } from 'framer-motion';
import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import { TrendingUp, Users, Building2, DollarSign, Activity, Loader2 } from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useAdminAnalytics } from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatWeek(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatMonth(iso: string): string {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

function StatCard({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  color: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-3">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <span className="text-[12px] text-muted-foreground">{label}</span>
      </div>
      <p className="mt-1 text-[18px] font-semibold tabular-nums text-foreground">{value}</p>
    </div>
  );
}

export default function AdminAnalyticsPage() {
  const { data, isLoading } = useAdminAnalytics();

  const engagement = data?.engagement;
  const weeklySignups = data?.weeklySignups ?? [];
  const monthlySignups = data?.monthlySignups ?? [];
  const weeklyOrgs = data?.weeklyOrgs ?? [];
  const monthlyDonations = data?.monthlyDonations ?? [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
          Platform Analytics
        </h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Growth metrics, engagement, and platform-wide trends.
        </p>
      </motion.div>

      {isLoading ? (
        <motion.div variants={itemVariants} className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </motion.div>
      ) : (
        <>
          {/* Engagement KPIs */}
          <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              icon={Activity}
              label="DAU"
              value={String(engagement?.dau ?? 0)}
              color="text-emerald-500"
            />
            <StatCard
              icon={Activity}
              label="WAU"
              value={String(engagement?.wau ?? 0)}
              color="text-blue-500"
            />
            <StatCard
              icon={Activity}
              label="MAU"
              value={String(engagement?.mau ?? 0)}
              color="text-purple-500"
            />
            <StatCard
              icon={Users}
              label="Total Users"
              value={Number(engagement?.total_users ?? 0).toLocaleString()}
              color="text-amber-500"
            />
          </motion.div>

          <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* Weekly User Signups */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <Users className="h-4 w-4 text-blue-500" />
                  Weekly User Signups (12 wk)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Week of</TableHead>
                      <TableHead className="text-right">New Users</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {weeklySignups.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={2}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No data
                        </TableCell>
                      </TableRow>
                    ) : (
                      weeklySignups.map((row: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-[13px]">{formatWeek(row.week)}</TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {Number(row.count).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Weekly Org Signups */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <Building2 className="h-4 w-4 text-purple-500" />
                  Weekly Org Signups (12 wk)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Week of</TableHead>
                      <TableHead className="text-right">New Orgs</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {weeklyOrgs.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={2}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No data
                        </TableCell>
                      </TableRow>
                    ) : (
                      weeklyOrgs.map((row: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-[13px]">{formatWeek(row.week)}</TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {Number(row.count).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Monthly User Signups */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                  Monthly User Signups (12 mo)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">New Users</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthlySignups.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={2}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No data
                        </TableCell>
                      </TableRow>
                    ) : (
                      monthlySignups.map((row: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-[13px]">{formatMonth(row.month)}</TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {Number(row.count).toLocaleString()}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>

            {/* Monthly Donation Volume */}
            <Card className="border-border/70 shadow-none">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-[13px] font-semibold">
                  <DollarSign className="h-4 w-4 text-amber-500" />
                  Monthly Donation Volume (12 mo)
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Month</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">Volume</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {monthlyDonations.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={3}
                          className="h-16 text-center text-[13px] text-muted-foreground"
                        >
                          No data
                        </TableCell>
                      </TableRow>
                    ) : (
                      monthlyDonations.map((row: any, i: number) => (
                        <TableRow key={i}>
                          <TableCell className="text-[13px]">{formatMonth(row.month)}</TableCell>
                          <TableCell className="text-right text-[13px] tabular-nums text-muted-foreground">
                            {Number(row.count).toLocaleString()}
                          </TableCell>
                          <TableCell className="text-right text-[13px] font-medium tabular-nums">
                            {formatCurrency(Number(row.volume))}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}
