'use client';

import { useAIOverviewQuery } from '@dl/api';
import { cn } from '@dl/ui/lib/utils';
const TYPES = [
  { key: 'direct' as const, label: 'Direct', color: 'text-emerald-600 dark:text-emerald-400' },
  { key: 'assisted' as const, label: 'Assisted', color: 'text-blue-600 dark:text-blue-400' },
  { key: 'influenced' as const, label: 'Influenced', color: 'text-amber-600 dark:text-amber-400' },
];

function formatDollars(n: number): string {
  return `$${Math.round(n).toLocaleString()}`;
}

export function AIAttributionRevenueWidget() {
  const { data: overview, isLoading } = useAIOverviewQuery();

  if (isLoading) {
    return (
      <div className="h-full p-4">
        <div className="h-3 w-32 animate-pulse rounded bg-muted mb-2" />
        <div className="h-7 w-24 animate-pulse rounded bg-muted mb-3" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-3 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  const rev = overview?.attributedRevenue ?? { direct: 0, assisted: 0, influenced: 0, total: 0 };

  return (
    <div className="h-full p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        Attributed Revenue
      </p>
      <p className="mt-1 text-[22px] font-semibold tabular-nums text-foreground leading-none">
        {formatDollars(rev.total)}
      </p>

      <div className="mt-3 space-y-2">
        {TYPES.map(({ key, label, color }) => {
          const amount = rev[key];
          const pct = rev.total > 0 ? (amount / rev.total) * 100 : 0;
          return (
            <div key={key} className="flex items-center justify-between text-[11px]">
              <div className="flex items-center gap-1.5">
                <div
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    key === 'direct'
                      ? 'bg-emerald-500'
                      : key === 'assisted'
                        ? 'bg-blue-500'
                        : 'bg-amber-500'
                  )}
                />
                <span className="text-muted-foreground">{label}</span>
              </div>
              <span className={cn('tabular-nums font-medium', color)}>
                {formatDollars(amount)}
                <span className="text-muted-foreground/60 ml-1">({pct.toFixed(0)}%)</span>
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
