'use client';

import { DollarSign, Users, TrendingUp, Calendar } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';
import { useDashboardStatsQuery } from '@dl/api';
import { formatCurrency } from '@/lib/format';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';
import type { WidgetType } from '@dl/api';

const KPI_MAP: Record<
  string,
  (stats: any) => { title: string; value: string; icon: any; trend?: { value: number; label: string }; subtitle?: string }
> = {
  'kpi-revenue': (s) => ({
    title: 'Revenue This Month',
    value: formatCurrency(s.revenue.thisMonth),
    icon: DollarSign,
    trend: { value: Number(s.revenue.trendPct.toFixed(1)), label: 'vs last month' },
    subtitle: s.revenue.total > 0 ? `${formatCurrency(s.revenue.total)} lifetime` : 'No data yet',
  }),
  'kpi-donors': (s) => ({
    title: 'Active Donors',
    value: s.donors.active.toLocaleString(),
    icon: Users,
    trend: { value: Number(s.donors.trendPct.toFixed(1)), label: 'new vs last month' },
    subtitle: `${s.donors.newThisMonth} new this month`,
  }),
  'kpi-campaigns': (s) => ({
    title: 'Active Campaigns',
    value: s.campaigns.active.toLocaleString(),
    icon: TrendingUp,
    subtitle: 'Currently running',
  }),
  'kpi-events': (s) => ({
    title: 'Upcoming Events',
    value: s.events.upcoming.toLocaleString(),
    icon: Calendar,
    subtitle: 'Published & scheduled',
  }),
};

export function KpiWidget({ type }: { type: WidgetType }) {
  const { dateRange } = useDashboardFilter();
  const { data: stats, isLoading } = useDashboardStatsQuery(dateRange);

  if (isLoading || !stats) {
    return <div className="h-full rounded-lg border border-border/40 bg-muted/30 animate-pulse" />;
  }

  const mapper = KPI_MAP[type];
  if (!mapper) return null;

  const props = mapper(stats);
  return <StatCard {...props} className="h-full" />;
}
