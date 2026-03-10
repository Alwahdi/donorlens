'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Button, Input, Label } from '@dl/ui/components/ui';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import {
  Send,
  CheckCircle2,
  Eye,
  MousePointerClick,
  AlertTriangle,
  XCircle,
  UserMinus,
  RefreshCw,
  BarChart3,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { CommunicationsNav } from '@/components/communications/CommunicationsNav';
import { EmptyState } from '@/components/ui/empty-state';
import type { CommunicationAnalytics } from '@dl/api';

function useCommunicationAnalyticsQuery(params: { from?: string; to?: string }) {
  return useQuery<CommunicationAnalytics>({
    queryKey: ['communication-analytics', params],
    queryFn: async () => {
      const { apiClient } = await import('@dl/api');
      const qs = new URLSearchParams();
      if (params.from) qs.set('from', params.from);
      if (params.to) qs.set('to', params.to);
      const q = qs.toString();
      return apiClient.get<CommunicationAnalytics>(
        `/api/communications/analytics${q ? `?${q}` : ''}`
      );
    },
    staleTime: 60 * 1000,
  });
}

function formatPct(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

function formatNum(value: number): string {
  return value.toLocaleString('en-US');
}

interface KpiCardProps {
  label: string;
  value: number;
  isRate?: boolean;
  icon: React.ElementType;
  color: string;
}

function KpiCard({ label, value, isRate, icon: Icon, color }: KpiCardProps) {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-4">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <Icon className={cn('h-3.5 w-3.5', color)} />
        {label}
      </div>
      <p className="mt-1.5 text-[22px] font-semibold text-foreground tracking-tight">
        {isRate ? formatPct(value) : formatNum(value)}
      </p>
    </div>
  );
}

export default function AnalyticsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const { data, isLoading, isError, refetch } = useCommunicationAnalyticsQuery({
    from: from || undefined,
    to: to || undefined,
  });

  const kpis: KpiCardProps[] = data
    ? [
        { label: 'Total Sent', value: data.totalSent, icon: Send, color: 'text-blue-500' },
        {
          label: 'Delivered',
          value: data.totalDelivered,
          icon: CheckCircle2,
          color: 'text-emerald-500',
        },
        { label: 'Opened', value: data.totalOpened, icon: Eye, color: 'text-indigo-500' },
        {
          label: 'Clicked',
          value: data.totalClicked,
          icon: MousePointerClick,
          color: 'text-purple-500',
        },
        {
          label: 'Bounced',
          value: data.totalBounced,
          icon: AlertTriangle,
          color: 'text-amber-500',
        },
        {
          label: 'Unsubscribed',
          value: data.totalUnsubscribed,
          icon: UserMinus,
          color: 'text-red-500',
        },
        {
          label: 'Avg Open Rate',
          value: data.avgOpenRate,
          isRate: true,
          icon: BarChart3,
          color: 'text-teal-500',
        },
      ]
    : [];

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants}>
        <CommunicationsNav />
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Email Analytics
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">Track your email performance</p>
        </div>
      </motion.div>

      <motion.div variants={itemVariants} className="flex items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="from" className="text-[12px] font-medium">
            From
          </Label>
          <DatePicker
            date={from ? new Date(from) : undefined}
            onSelect={(d) => setFrom(d ? d.toISOString().slice(0, 10) : '')}
            placeholder="Start date"
            className="w-40"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="to" className="text-[12px] font-medium">
            To
          </Label>
          <DatePicker
            date={to ? new Date(to) : undefined}
            onSelect={(d) => setTo(d ? d.toISOString().slice(0, 10) : '')}
            placeholder="End date"
            className="w-40"
          />
        </div>
        {(from || to) && (
          <Button
            variant="ghost"
            size="sm"
            className="h-9 text-[12px]"
            onClick={() => {
              setFrom('');
              setTo('');
            }}
          >
            Clear
          </Button>
        )}
      </motion.div>

      {isLoading ? (
        <motion.div variants={itemVariants} className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} className="h-20 agent-shimmer rounded-lg border border-border/60" />
            ))}
          </div>
          <div className="h-64 agent-shimmer rounded-lg border border-border/60" />
        </motion.div>
      ) : isError ? (
        <motion.div variants={itemVariants}>
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load analytics</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </motion.div>
      ) : !data ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            icon={BarChart3}
            title="No analytics data"
            description="Send your first email campaign to see analytics here"
          />
        </motion.div>
      ) : (
        <>
          <motion.div
            variants={itemVariants}
            className="grid gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7"
          >
            {kpis.map((kpi) => (
              <KpiCard key={kpi.label} {...kpi} />
            ))}
          </motion.div>

          <motion.div variants={itemVariants}>
            <div className="rounded-lg border border-border/60 bg-card">
              <div className="border-b border-border/40 px-4 py-3">
                <h2 className="text-[14px] font-semibold text-foreground">Top Campaigns</h2>
                <p className="text-[12px] text-muted-foreground">
                  Best performing campaigns by open rate
                </p>
              </div>
              {data.topCampaigns.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
                  No campaign data available
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-border/40 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2.5">Campaign</th>
                        <th className="px-4 py-2.5 text-right">Sent</th>
                        <th className="px-4 py-2.5 text-right">Open Rate</th>
                        <th className="px-4 py-2.5 text-right">Click Rate</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topCampaigns.map((c) => (
                        <tr
                          key={c.id}
                          className="border-b border-border/20 last:border-0 hover:bg-muted/20 transition-colors"
                        >
                          <td className="px-4 py-2.5 font-medium text-foreground">{c.name}</td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground">
                            {formatNum(c.sentCount)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground">
                            {formatPct(c.openRate)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground">
                            {formatPct(c.clickRate)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>

          <motion.div variants={itemVariants}>
            <div className="rounded-lg border border-border/60 bg-card">
              <div className="border-b border-border/40 px-4 py-3">
                <h2 className="text-[14px] font-semibold text-foreground">Campaigns by Month</h2>
                <p className="text-[12px] text-muted-foreground">
                  Monthly campaign activity and volume
                </p>
              </div>
              {data.campaignsByMonth.length === 0 ? (
                <p className="px-4 py-8 text-center text-[13px] text-muted-foreground">
                  No monthly data available
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead>
                      <tr className="border-b border-border/40 text-left text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        <th className="px-4 py-2.5">Month</th>
                        <th className="px-4 py-2.5 text-right">Campaigns</th>
                        <th className="px-4 py-2.5 text-right">Total Sent</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.campaignsByMonth.map((m) => (
                        <tr
                          key={m.month}
                          className="border-b border-border/20 last:border-0 hover:bg-muted/20 transition-colors"
                        >
                          <td className="px-4 py-2.5 font-medium text-foreground">{m.month}</td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground">
                            {formatNum(m.count)}
                          </td>
                          <td className="px-4 py-2.5 text-right text-muted-foreground">
                            {formatNum(m.sent)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </motion.div>
        </>
      )}
    </motion.div>
  );
}
