'use client';

import { useState } from 'react';
import { BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIUsageDailyQuery } from '@dl/api';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

type ViewMode = 'tokens' | 'cost' | 'requests';

function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(new Date(iso));
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function ChartSkeleton() {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-5">
      <div className="animate-pulse space-y-4">
        <div className="flex items-center gap-2">
          <div className="h-4 w-4 rounded bg-muted" />
          <div className="h-4 w-32 rounded bg-muted" />
        </div>
        <div className="h-[280px] w-full rounded bg-muted/50" />
      </div>
    </div>
  );
}

const VIEW_CONFIG: Record<
  ViewMode,
  { dataKey: string; label: string; color: string; formatter: (v: number) => string }
> = {
  tokens: {
    dataKey: 'totalTokens',
    label: 'Tokens',
    color: '#3b82f6',
    formatter: formatNumber,
  },
  cost: {
    dataKey: 'costUsd',
    label: 'Cost',
    color: '#10b981',
    formatter: (v) => `$${v.toFixed(2)}`,
  },
  requests: {
    dataKey: 'requestCount',
    label: 'Requests',
    color: '#8b5cf6',
    formatter: (v) => v.toLocaleString(),
  },
};

export function DailyUsageChart() {
  const [view, setView] = useState<ViewMode>('tokens');
  const { data: dailyData, isLoading } = useAIUsageDailyQuery(30);

  if (isLoading) return <ChartSkeleton />;

  const chartData = (dailyData ?? []).map((d) => ({
    ...d,
    totalTokens: d.inputTokens + d.outputTokens,
    dateLabel: formatShortDate(d.date),
  }));

  const config = VIEW_CONFIG[view];

  return (
    <div className="rounded-lg border border-border/60 bg-card p-5">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-4 w-4 text-blue-500" />
          <h2 className="text-[13px] font-semibold text-foreground">Daily Usage (30 days)</h2>
        </div>

        <div className="flex rounded-md border border-border/60 overflow-hidden">
          {(['tokens', 'cost', 'requests'] as const).map((mode) => (
            <button
              key={mode}
              onClick={() => setView(mode)}
              className={cn(
                'px-2.5 py-1 text-[11px] font-medium transition-colors',
                view === mode
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-background text-muted-foreground hover:text-foreground'
              )}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {chartData.length === 0 ? (
        <div className="flex items-center justify-center h-[280px] text-[12px] text-muted-foreground">
          No usage data for this period.
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={chartData} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={`gradient-${view}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={config.color} stopOpacity={0.2} />
                <stop offset="95%" stopColor={config.color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-border/30" />
            <XAxis
              dataKey="dateLabel"
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
              tickLine={false}
              axisLine={false}
              tickFormatter={config.formatter}
              width={56}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--card)',
                border: '1px solid var(--border)',
                borderRadius: '6px',
                fontSize: '12px',
                padding: '8px 12px',
              }}
              labelStyle={{ color: 'var(--foreground)', fontWeight: 600, marginBottom: 4 }}
              formatter={(value?: number | string) => [
                config.formatter(Number(value ?? 0)),
                config.label,
              ]}
            />
            <Area
              type="monotone"
              dataKey={config.dataKey}
              stroke={config.color}
              strokeWidth={2}
              fill={`url(#gradient-${view})`}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
