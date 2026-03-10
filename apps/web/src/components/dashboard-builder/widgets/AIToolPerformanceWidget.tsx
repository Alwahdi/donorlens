'use client';

import { useAIToolMetricsQuery } from '@dl/api';
import { cn } from '@dl/ui/lib/utils';

export function AIToolPerformanceWidget() {
  const { data: tools = [], isLoading } = useAIToolMetricsQuery();

  const top5 = [...tools].sort((a, b) => b.totalCalls - a.totalCalls).slice(0, 5);

  if (isLoading) {
    return (
      <div className="h-full p-4">
        <div className="h-3 w-32 animate-pulse rounded bg-muted mb-3" />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-3">
        Top Tools by Usage
      </p>

      {top5.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">No tool data yet.</p>
      ) : (
        <table className="w-full text-[11px]">
          <thead>
            <tr className="border-b border-border/40">
              <th className="pb-1.5 text-left font-medium text-muted-foreground">Tool</th>
              <th className="pb-1.5 text-right font-medium text-muted-foreground">Calls</th>
              <th className="pb-1.5 text-right font-medium text-muted-foreground">Success</th>
            </tr>
          </thead>
          <tbody>
            {top5.map((tool) => (
              <tr key={tool.toolName} className="border-b border-border/10 last:border-0">
                <td className="py-1.5 font-medium text-foreground truncate max-w-[120px]">
                  {tool.toolName}
                </td>
                <td className="py-1.5 text-right tabular-nums text-foreground">
                  {tool.totalCalls.toLocaleString()}
                </td>
                <td className="py-1.5 text-right">
                  <span
                    className={cn(
                      'tabular-nums font-medium',
                      tool.successRate >= 0.95
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tool.successRate >= 0.8
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-red-500'
                    )}
                  >
                    {(tool.successRate * 100).toFixed(0)}%
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
