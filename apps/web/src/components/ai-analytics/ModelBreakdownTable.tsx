'use client';

import { Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIUsageOverviewQuery } from '@dl/api';

const TIER_STYLES: Record<string, string> = {
  premium: 'border-violet-500/20 bg-violet-500/10 text-violet-700 dark:text-violet-400',
  standard: 'border-blue-500/20 bg-blue-500/10 text-blue-700 dark:text-blue-400',
  economy: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
};

function TableSkeleton() {
  return (
    <div className="animate-pulse space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="h-8 w-full rounded bg-muted/50" />
      ))}
    </div>
  );
}

export function ModelBreakdownTable() {
  const { data, isLoading } = useAIUsageOverviewQuery();

  const models = data?.modelBreakdown
    ? [...data.modelBreakdown].sort((a, b) => b.costUsd - a.costUsd)
    : [];

  return (
    <div className="rounded-lg border border-border/60 bg-card p-5">
      <div className="flex items-center gap-2 mb-4">
        <Layers className="h-4 w-4 text-violet-500" />
        <h2 className="text-[13px] font-semibold text-foreground">Model Breakdown</h2>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : models.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">No model usage data yet.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[12px]">
            <thead>
              <tr className="border-b border-border/40">
                <th className="pb-2 text-left font-medium text-muted-foreground">Model</th>
                <th className="pb-2 text-left font-medium text-muted-foreground">Tier</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Input Tokens</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Output Tokens</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Cost</th>
                <th className="pb-2 text-right font-medium text-muted-foreground">Requests</th>
              </tr>
            </thead>
            <tbody>
              {models.map((model) => (
                <tr key={model.modelName} className="border-b border-border/20 last:border-0">
                  <td className="py-2.5 font-medium text-foreground">{model.modelName}</td>
                  <td className="py-2.5">
                    <span
                      className={cn(
                        'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium capitalize',
                        TIER_STYLES[model.modelTier.toLowerCase()] ??
                          'border-border/60 text-muted-foreground'
                      )}
                    >
                      {model.modelTier}
                    </span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-foreground">
                    {model.inputTokens.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-foreground">
                    {model.outputTokens.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-foreground">
                    ${model.costUsd.toFixed(2)}
                  </td>
                  <td className="py-2.5 text-right tabular-nums text-muted-foreground">
                    {model.requestCount.toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
