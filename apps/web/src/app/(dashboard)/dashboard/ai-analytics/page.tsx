'use client';

import { useState, useMemo } from 'react';
import {
  MessageSquare,
  ThumbsUp,
  DollarSign,
  Wrench,
  TrendingUp,
  TrendingDown,
  FlaskConical,
  BarChart3,
  Gauge,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useAIOverviewQuery,
  useAIToolMetricsQuery,
  useAIAttributionQuery,
  useAIFeedbackMetricsQuery,
  useAIExperimentsQuery,
} from '@dl/api';
import { UsageOverviewCards } from '@/components/ai-analytics/UsageOverviewCards';
import { DailyUsageChart } from '@/components/ai-analytics/DailyUsageChart';
import { ModelBreakdownTable } from '@/components/ai-analytics/ModelBreakdownTable';
import { TopUsersTable } from '@/components/ai-analytics/TopUsersTable';

type Tab = 'performance' | 'usage';

function formatPct(n: number): string {
  return `${(n * 100).toFixed(1)}%`;
}

function formatMs(ms: number): string {
  return ms < 1000 ? `${Math.round(ms)}ms` : `${(ms / 1000).toFixed(1)}s`;
}

function formatDate(d: string): string {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDollars(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

export default function AIAnalyticsPage() {
  const [activeTab, setActiveTab] = useState<Tab>('performance');
  const [dateRange, setDateRange] = useState<{ from: string; to: string }>({
    from: '',
    to: '',
  });

  const from = dateRange.from || undefined;
  const to = dateRange.to || undefined;

  const { data: overview, isLoading: overviewLoading } = useAIOverviewQuery(from, to);
  const { data: tools = [], isLoading: toolsLoading } = useAIToolMetricsQuery(from, to);
  const { data: attribution = [] } = useAIAttributionQuery(from, to);
  const { data: feedbackMetrics } = useAIFeedbackMetricsQuery(from, to);
  const { data: experiments = [] } = useAIExperimentsQuery();

  const sortedTools = useMemo(
    () => [...tools].sort((a, b) => b.totalCalls - a.totalCalls),
    [tools]
  );

  const tabs: { key: Tab; label: string; icon: typeof BarChart3 }[] = [
    { key: 'performance', label: 'Performance', icon: BarChart3 },
    { key: 'usage', label: 'Usage & Cost', icon: Gauge },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">AI Analytics</h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Performance, attribution, and feedback metrics
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={dateRange.from}
            onChange={(e) => setDateRange((prev) => ({ ...prev, from: e.target.value }))}
            className="rounded-md border border-border/60 bg-background px-2.5 py-1.5 text-[12px] text-foreground"
            placeholder="From"
          />
          <span className="text-[12px] text-muted-foreground">to</span>
          <input
            type="date"
            value={dateRange.to}
            onChange={(e) => setDateRange((prev) => ({ ...prev, to: e.target.value }))}
            className="rounded-md border border-border/60 bg-background px-2.5 py-1.5 text-[12px] text-foreground"
            placeholder="To"
          />
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 border-b border-border/60">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-2 text-[13px] font-medium transition-colors border-b-2 -mb-px',
              activeTab === tab.key
                ? 'border-primary text-foreground'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            <tab.icon className="h-3.5 w-3.5" />
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'performance' && (
        <>
          {/* KPI Cards */}
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              {
                title: 'Total Conversations',
                value: overview?.totalConversations,
                icon: MessageSquare,
                color: 'text-blue-500',
              },
              {
                title: 'Feedback Score',
                value: overview ? `${(overview.positiveRate * 100).toFixed(0)}%` : undefined,
                icon: ThumbsUp,
                color: 'text-emerald-500',
              },
              {
                title: 'Attributed Revenue',
                value: overview ? formatDollars(overview.attributedRevenue.total) : undefined,
                icon: DollarSign,
                color: 'text-violet-500',
              },
              {
                title: 'Tool Calls',
                value: overview?.totalToolCalls,
                icon: Wrench,
                color: 'text-amber-500',
              },
            ].map((card) => (
              <div key={card.title} className="rounded-lg border border-border/60 bg-card p-4">
                <div className="flex items-center gap-2 mb-2">
                  <card.icon className={cn('h-4 w-4', card.color)} />
                  <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
                    {card.title}
                  </p>
                </div>
                <p className="text-[22px] font-semibold tabular-nums text-foreground">
                  {card.value ?? '--'}
                </p>
              </div>
            ))}
          </div>

          {/* Attribution Revenue */}
          <div className="rounded-lg border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <DollarSign className="h-4 w-4 text-violet-500" />
              <h2 className="text-[13px] font-semibold text-foreground">Attribution Revenue</h2>
            </div>

            <div className="grid gap-3 sm:grid-cols-3 mb-4">
              {overview &&
                (['direct', 'assisted', 'influenced'] as const).map((type) => {
                  const amount = overview.attributedRevenue[type];
                  const colors = {
                    direct: 'border-l-emerald-500',
                    assisted: 'border-l-blue-500',
                    influenced: 'border-l-amber-500',
                  };
                  return (
                    <div
                      key={type}
                      className={cn(
                        'rounded-md border border-border/60 border-l-[3px] bg-background px-4 py-3',
                        colors[type]
                      )}
                    >
                      <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground capitalize">
                        {type}
                      </p>
                      <p className="mt-1 text-[20px] font-semibold tabular-nums text-foreground">
                        {formatDollars(amount)}
                      </p>
                    </div>
                  );
                })}
            </div>

            {attribution.length > 0 && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2">
                  By Outcome Event
                </p>
                <div className="space-y-2">
                  {attribution.map((a) => {
                    const totalRev = overview?.attributedRevenue.total ?? 1;
                    const pct = totalRev > 0 ? (a.totalValue / totalRev) * 100 : 0;
                    return (
                      <div key={a.outcomeEvent} className="space-y-1">
                        <div className="flex items-center justify-between text-[12px]">
                          <span className="font-medium text-foreground">{a.outcomeEvent}</span>
                          <span className="tabular-nums text-muted-foreground">
                            {formatDollars(a.totalValue)}{' '}
                            <span className="text-[11px]">({a.count})</span>
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-violet-500/60 transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Tool Performance */}
          <div className="rounded-lg border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <Wrench className="h-4 w-4 text-amber-500" />
              <h2 className="text-[13px] font-semibold text-foreground">Tool Performance</h2>
            </div>

            {sortedTools.length === 0 && !toolsLoading ? (
              <p className="text-[12px] text-muted-foreground">No tool usage data yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="border-b border-border/40">
                      <th className="pb-2 text-left font-medium text-muted-foreground">Tool</th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">Calls</th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Success Rate
                      </th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Avg Duration
                      </th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Error Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedTools.map((tool) => (
                      <tr key={tool.toolName} className="border-b border-border/20 last:border-0">
                        <td className="py-2.5">
                          <span className="font-medium text-foreground">{tool.toolName}</span>
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-foreground">
                          {tool.totalCalls.toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                              <div
                                className={cn(
                                  'h-full rounded-full transition-all',
                                  tool.successRate >= 0.95
                                    ? 'bg-emerald-500'
                                    : tool.successRate >= 0.8
                                      ? 'bg-amber-500'
                                      : 'bg-red-500'
                                )}
                                style={{ width: `${tool.successRate * 100}%` }}
                              />
                            </div>
                            <span className="tabular-nums text-foreground">
                              {formatPct(tool.successRate)}
                            </span>
                          </div>
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                          {formatMs(tool.avgDurationMs)}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={cn(
                              'tabular-nums',
                              tool.errorRate > 0.1
                                ? 'text-red-500'
                                : tool.errorRate > 0.05
                                  ? 'text-amber-500'
                                  : 'text-muted-foreground'
                            )}
                          >
                            {formatPct(tool.errorRate)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Feedback Section */}
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Feedback Ratio */}
            <div className="rounded-lg border border-border/60 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <ThumbsUp className="h-4 w-4 text-emerald-500" />
                <h2 className="text-[13px] font-semibold text-foreground">Feedback Summary</h2>
              </div>

              {feedbackMetrics ? (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="flex-1">
                      <p className="text-[11px] text-muted-foreground mb-1">Positive / Negative</p>
                      <div className="flex h-3 w-full overflow-hidden rounded-full bg-muted">
                        {feedbackMetrics.totalFeedback > 0 && (
                          <>
                            <div
                              className="h-full bg-emerald-500 transition-all"
                              style={{
                                width: `${(feedbackMetrics.positiveCount / feedbackMetrics.totalFeedback) * 100}%`,
                              }}
                            />
                            <div
                              className="h-full bg-red-400 transition-all"
                              style={{
                                width: `${(feedbackMetrics.negativeCount / feedbackMetrics.totalFeedback) * 100}%`,
                              }}
                            />
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-[11px] text-muted-foreground">Total</p>
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">
                        {feedbackMetrics.totalFeedback}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-emerald-600 dark:text-emerald-400">Positive</p>
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">
                        {feedbackMetrics.positiveCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] text-red-500">Negative</p>
                      <p className="text-[18px] font-semibold tabular-nums text-foreground">
                        {feedbackMetrics.negativeCount}
                      </p>
                    </div>
                  </div>

                  {feedbackMetrics.avgRating !== 0 && (
                    <div>
                      <p className="text-[11px] font-medium text-muted-foreground mb-1">
                        Avg Rating:{' '}
                        <span className="font-semibold text-foreground">
                          {feedbackMetrics.avgRating.toFixed(2)}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-[12px] text-muted-foreground">No feedback data yet.</p>
              )}
            </div>

            {/* Feedback Trend */}
            <div className="rounded-lg border border-border/60 bg-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <BarChart3 className="h-4 w-4 text-blue-500" />
                <h2 className="text-[13px] font-semibold text-foreground">Feedback Trend</h2>
              </div>

              {feedbackMetrics && feedbackMetrics.trend.length > 0 ? (
                <div className="space-y-3">
                  <FeedbackTrendChart data={feedbackMetrics.trend} />

                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px]">
                      <thead>
                        <tr className="border-b border-border/40">
                          <th className="pb-1.5 text-left font-medium text-muted-foreground">
                            Date
                          </th>
                          <th className="pb-1.5 text-right font-medium text-muted-foreground">
                            Avg Score
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {feedbackMetrics.trend.slice(-7).map((t) => (
                          <tr key={t.date} className="border-b border-border/10 last:border-0">
                            <td className="py-1.5 text-muted-foreground">{formatDate(t.date)}</td>
                            <td className="py-1.5 text-right tabular-nums text-foreground">
                              {(t.avgRating * 100).toFixed(0)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <p className="text-[12px] text-muted-foreground">No trend data yet.</p>
              )}
            </div>
          </div>

          {/* Experiments */}
          <div className="rounded-lg border border-border/60 bg-card p-5">
            <div className="flex items-center gap-2 mb-4">
              <FlaskConical className="h-4 w-4 text-violet-500" />
              <h2 className="text-[13px] font-semibold text-foreground">Active Experiments</h2>
            </div>

            {experiments.length === 0 ? (
              <p className="text-[12px] text-muted-foreground">No experiments configured.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-[12px]">
                  <thead>
                    <tr className="border-b border-border/40">
                      <th className="pb-2 text-left font-medium text-muted-foreground">Name</th>
                      <th className="pb-2 text-left font-medium text-muted-foreground">Type</th>
                      <th className="pb-2 text-left font-medium text-muted-foreground">Status</th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Variants
                      </th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Sample Size
                      </th>
                      <th className="pb-2 text-right font-medium text-muted-foreground">
                        Progress
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {experiments.map((exp) => (
                      <tr key={exp.id} className="border-b border-border/20 last:border-0">
                        <td className="py-2.5 font-medium text-foreground">{exp.name}</td>
                        <td className="py-2.5 text-muted-foreground capitalize">
                          {exp.experimentType}
                        </td>
                        <td className="py-2.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                              exp.status === 'running'
                                ? 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                                : exp.status === 'completed'
                                  ? 'border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400'
                                  : exp.status === 'paused'
                                    ? 'border-amber-500/20 bg-amber-500/10 text-amber-700 dark:text-amber-400'
                                    : 'border-border/60 text-muted-foreground'
                            )}
                          >
                            {exp.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-foreground">
                          {exp.variants.length}
                        </td>
                        <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                          {exp.minSampleSize.toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right">
                          <span className="tabular-nums text-muted-foreground text-[11px]">
                            {exp.confidenceLevel * 100}% CI
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {activeTab === 'usage' && (
        <>
          <UsageOverviewCards />
          <DailyUsageChart />
          <div className="grid gap-4 lg:grid-cols-2">
            <ModelBreakdownTable />
            <TopUsersTable />
          </div>
        </>
      )}
    </div>
  );
}

function FeedbackTrendChart({ data }: { data: { date: string; avgRating: number }[] }) {
  if (data.length < 2) return null;

  const width = 320;
  const height = 60;
  const padding = 4;
  const chartW = width - padding * 2;
  const chartH = height - padding * 2;

  const min = Math.min(...data.map((d) => d.avgRating));
  const max = Math.max(...data.map((d) => d.avgRating));
  const range = max - min || 0.1;

  const points = data.map((d, i) => {
    const x = padding + (i / (data.length - 1)) * chartW;
    const y = padding + chartH - ((d.avgRating - min) / range) * chartH;
    return `${x},${y}`;
  });

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" preserveAspectRatio="none">
      <polyline
        points={points.join(' ')}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="text-primary"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <polyline
        points={`${padding},${height - padding} ${points.join(' ')} ${width - padding},${height - padding}`}
        fill="currentColor"
        className="text-primary/10"
      />
    </svg>
  );
}
