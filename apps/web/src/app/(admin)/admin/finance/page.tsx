'use client';

export const dynamic = 'force-dynamic';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@dl/ui/components/ui/table';
import {
  CreditCard,
  DollarSign,
  TrendingUp,
  Building2,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { containerVariants, itemVariants } from '@/lib/motion';
import { formatRelativeDate } from '@/lib/format';
import {
  useAdminStripeAccounts,
  useAdminStripeStats,
  useAdminFinanceFees,
  useAdminFinanceTopOrgs,
  useAdminSubscriptions,
} from '@/hooks/useAdminQuery';

function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function AdminFinancePage() {
  const [tab, setTab] = useState<'overview' | 'stripe' | 'subscriptions'>('overview');
  const { data: stripeStats } = useAdminStripeStats();
  const { data: fees } = useAdminFinanceFees();
  const { data: topOrgs } = useAdminFinanceTopOrgs();
  const { data: stripeData, isLoading: stripeLoading } = useAdminStripeAccounts({
    page: 1,
    limit: 100,
  });
  const { data: subsData, isLoading: subsLoading } = useAdminSubscriptions({ page: 1, limit: 100 });

  const totals = fees?.totals as any;
  const monthly = fees?.monthly ?? [];
  const stripeAccounts = stripeData?.data ?? [];
  const subscriptions = subsData?.data ?? [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <h1 className="text-[18px] font-semibold tracking-tight text-foreground">Finance</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">
          Platform revenue, Stripe accounts, and subscriptions.
        </p>
      </motion.div>

      {/* KPI Cards */}
      <motion.div variants={itemVariants} className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          icon={DollarSign}
          label="Total Volume"
          value={formatCurrency(Number(totals?.total_volume ?? 0))}
          color="text-emerald-500"
        />
        <StatCard
          icon={TrendingUp}
          label="Total Fees"
          value={formatCurrency(Number(totals?.total_fees ?? 0))}
          color="text-amber-500"
        />
        <StatCard
          icon={DollarSign}
          label="MTD Volume"
          value={formatCurrency(Number(totals?.mtd_volume ?? 0))}
          color="text-blue-500"
        />
        <StatCard
          icon={CreditCard}
          label="Stripe Connected"
          value={String(stripeStats?.active ?? 0)}
          color="text-purple-500"
        />
      </motion.div>

      {/* Tabs */}
      <motion.div variants={itemVariants} className="flex gap-1 border-b border-border">
        {(['overview', 'stripe', 'subscriptions'] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-3 py-2 text-[13px] font-medium border-b-2 transition-colors capitalize ${
              tab === t
                ? 'border-amber-500 text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </motion.div>

      {tab === 'overview' && (
        <motion.div variants={itemVariants} className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          {/* Monthly Revenue */}
          <div className="rounded-lg border bg-card p-4">
            <h3 className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Monthly Revenue (Last 12mo)
            </h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Month</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>Fees</TableHead>
                  <TableHead>Transactions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {monthly.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={4}
                      className="h-16 text-center text-[13px] text-muted-foreground"
                    >
                      No revenue data
                    </TableCell>
                  </TableRow>
                ) : (
                  (monthly as any[]).map((m: any, i: number) => (
                    <TableRow key={i}>
                      <TableCell className="text-[13px]">
                        {new Date(m.month).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        })}
                      </TableCell>
                      <TableCell className="text-[13px] font-medium tabular-nums">
                        {formatCurrency(Number(m.total_volume))}
                      </TableCell>
                      <TableCell className="text-[13px] tabular-nums text-amber-600">
                        {formatCurrency(Number(m.platform_fees))}
                      </TableCell>
                      <TableCell className="text-[13px] tabular-nums text-muted-foreground">
                        {Number(m.transaction_count)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {/* Top Orgs */}
          <div className="rounded-lg border bg-card p-4">
            <h3 className="text-[13px] font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Top Organizations by Volume
            </h3>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Volume</TableHead>
                  <TableHead>Fees</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(topOrgs ?? []).length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={3}
                      className="h-16 text-center text-[13px] text-muted-foreground"
                    >
                      No data
                    </TableCell>
                  </TableRow>
                ) : (
                  (topOrgs as any[]).map((org: any) => (
                    <TableRow key={org.id}>
                      <TableCell className="text-[13px] font-medium">{org.name}</TableCell>
                      <TableCell className="text-[13px] tabular-nums">
                        {formatCurrency(Number(org.total_volume))}
                      </TableCell>
                      <TableCell className="text-[13px] tabular-nums text-amber-600">
                        {formatCurrency(Number(org.total_fees))}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>
      )}

      {tab === 'stripe' && (
        <motion.div variants={itemVariants} className="space-y-3">
          {/* Stripe stats */}
          <div className="grid grid-cols-4 gap-3">
            <MiniStat label="Total" value={stripeStats?.total ?? 0} />
            <MiniStat label="Active" value={stripeStats?.active ?? 0} />
            <MiniStat label="Pending" value={stripeStats?.pendingOnboarding ?? 0} />
            <MiniStat label="Restricted" value={stripeStats?.restricted ?? 0} />
          </div>

          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Stripe ID</TableHead>
                  <TableHead>Charges</TableHead>
                  <TableHead>Payouts</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Connected</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {stripeLoading ? (
                  <TableRow>
                    <TableCell colSpan={6} className="h-24 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : stripeAccounts.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-24 text-center text-[13px] text-muted-foreground"
                    >
                      No Stripe accounts connected
                    </TableCell>
                  </TableRow>
                ) : (
                  stripeAccounts.map((account: any) => (
                    <TableRow key={account.id}>
                      <TableCell className="text-[13px] font-medium">{account.org_name}</TableCell>
                      <TableCell className="text-[12px] font-mono text-muted-foreground">
                        {account.stripe_account_id}
                      </TableCell>
                      <TableCell>
                        {account.charges_enabled ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-red-500" />
                        )}
                      </TableCell>
                      <TableCell>
                        {account.payouts_enabled ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <AlertCircle className="h-4 w-4 text-red-500" />
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={account.onboarding_complete ? 'success' : 'warning'}
                          size="sm"
                        >
                          {account.onboarding_complete ? 'Active' : 'Onboarding'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[12px] text-muted-foreground">
                        {formatRelativeDate(account.created_at)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>
      )}

      {tab === 'subscriptions' && (
        <motion.div variants={itemVariants}>
          <div className="rounded-md border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Organization</TableHead>
                  <TableHead>Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Created</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {subsLoading ? (
                  <TableRow>
                    <TableCell colSpan={5} className="h-24 text-center">
                      <Loader2 className="mx-auto h-5 w-5 animate-spin text-muted-foreground" />
                    </TableCell>
                  </TableRow>
                ) : subscriptions.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={5}
                      className="h-24 text-center text-[13px] text-muted-foreground"
                    >
                      No subscriptions
                    </TableCell>
                  </TableRow>
                ) : (
                  subscriptions.map((sub: any) => (
                    <TableRow key={sub.id}>
                      <TableCell className="text-[13px] font-medium">{sub.org_name}</TableCell>
                      <TableCell className="text-[13px]">
                        {sub.plan_id ?? sub.stripe_price_id ?? '—'}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            sub.status === 'active'
                              ? 'success'
                              : sub.status === 'past_due'
                                ? 'destructive'
                                : 'secondary'
                          }
                          size="sm"
                        >
                          {sub.status}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-[13px] tabular-nums">
                        {sub.amount ? formatCurrency(Number(sub.amount) / 100) : '—'}
                      </TableCell>
                      <TableCell className="text-[12px] text-muted-foreground">
                        {formatRelativeDate(sub.created_at)}
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </motion.div>
      )}
    </motion.div>
  );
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

function MiniStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border bg-card/50 p-2.5 text-center">
      <p className="text-[18px] font-semibold tabular-nums text-foreground">{value}</p>
      <p className="text-[11px] text-muted-foreground">{label}</p>
    </div>
  );
}
