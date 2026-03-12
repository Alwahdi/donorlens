'use client';

import { Cpu, DollarSign, Activity, AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIUsageOverviewQuery } from '@dl/api';

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toLocaleString();
}

function formatCost(n: number): string {
  return `$${n.toFixed(2)}`;
}

function Skeleton() {
  return (
    <div className="rounded-md border border-border/70 bg-card px-4 py-3.5 space-y-3 animate-pulse">
      <div className="h-3 w-24 rounded bg-muted" />
      <div className="h-6 w-20 rounded bg-muted" />
      <div className="h-2 w-full rounded-full bg-muted" />
    </div>
  );
}

export function UsageOverviewCards() {
  const { data, isLoading } = useAIUsageOverviewQuery();

  if (isLoading || !data) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} />
        ))}
      </div>
    );
  }

  const pct = data.percentUsed;
  const progressColor = pct > 95 ? 'bg-red-500' : pct > 80 ? 'bg-amber-500' : 'bg-emerald-500';

  const progressTextColor =
    pct > 95
      ? 'text-red-600 dark:text-red-400'
      : pct > 80
        ? 'text-amber-600 dark:text-amber-400'
        : 'text-muted-foreground';

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {/* Tokens Used */}
      <div className="rounded-md border border-border/70 border-l-[3px] border-l-blue-500 bg-card px-4 py-3.5">
        <div className="flex items-center gap-2 mb-1.5">
          <Cpu className="h-3.5 w-3.5 text-blue-500" />
          <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
            Tokens Used
          </p>
        </div>
        <p className="text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
          {formatNumber(data.tokensUsed)}
        </p>
        <div className="mt-2.5 space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted-foreground">
              of {formatNumber(data.tokenLimit)}
            </span>
            <span className={cn('text-[11px] font-medium tabular-nums', progressTextColor)}>
              {pct.toFixed(1)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full transition-all', progressColor)}
              style={{ width: `${Math.min(pct, 100)}%` }}
            />
          </div>
        </div>
        {pct > 80 && (
          <div className="mt-2 flex items-center gap-1">
            <AlertTriangle
              className={cn('h-3 w-3', pct > 95 ? 'text-red-500' : 'text-amber-500')}
            />
            <span
              className={cn(
                'text-[10px] font-medium',
                pct > 95 ? 'text-red-600 dark:text-red-400' : 'text-amber-600 dark:text-amber-400'
              )}
            >
              {pct > 95 ? 'Token limit nearly reached' : 'Approaching token limit'}
            </span>
          </div>
        )}
      </div>

      {/* Monthly Cost */}
      <div className="rounded-md border border-border/70 border-l-[3px] border-l-emerald-500 bg-card px-4 py-3.5">
        <div className="flex items-center gap-2 mb-1.5">
          <DollarSign className="h-3.5 w-3.5 text-emerald-500" />
          <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
            Monthly Cost
          </p>
        </div>
        <p className="text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
          {formatCost(data.costUsd)}
        </p>
        <span className="mt-2 inline-block text-[11px] text-muted-foreground">
          This billing cycle
        </span>
      </div>

      {/* Total Requests */}
      <div className="rounded-md border border-border/70 border-l-[3px] border-l-violet-500 bg-card px-4 py-3.5">
        <div className="flex items-center gap-2 mb-1.5">
          <Activity className="h-3.5 w-3.5 text-violet-500" />
          <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
            Total Requests
          </p>
        </div>
        <p className="text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
          {data.requestCount.toLocaleString()}
        </p>
        <span className="mt-2 inline-block text-[11px] text-muted-foreground">This month</span>
      </div>

      {/* Models Active */}
      <div className="rounded-md border border-border/70 border-l-[3px] border-l-amber-500 bg-card px-4 py-3.5">
        <div className="flex items-center gap-2 mb-1.5">
          <Cpu className="h-3.5 w-3.5 text-amber-500" />
          <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
            Models Active
          </p>
        </div>
        <p className="text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
          {data.modelBreakdown.length}
        </p>
        <span className="mt-2 inline-block text-[11px] text-muted-foreground">
          Across all tiers
        </span>
      </div>
    </div>
  );
}
