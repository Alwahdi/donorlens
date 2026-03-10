'use client';

import { useAIFeedbackMetricsQuery } from '@dl/api';

export function AIFeedbackSummaryWidget() {
  const { data: metrics, isLoading } = useAIFeedbackMetricsQuery();

  if (isLoading) {
    return (
      <div className="h-full p-4">
        <div className="h-3 w-32 animate-pulse rounded bg-muted mb-2" />
        <div className="h-7 w-16 animate-pulse rounded bg-muted mb-3" />
        <div className="h-3 w-full animate-pulse rounded bg-muted" />
      </div>
    );
  }

  const positiveCount = metrics?.positiveCount ?? 0;
  const negativeCount = metrics?.negativeCount ?? 0;
  const total = metrics?.totalFeedback ?? 0;
  const positiveRate = total > 0 ? positiveCount / total : 0;

  return (
    <div className="h-full p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
        AI Feedback
      </p>
      <p className="mt-1 text-[22px] font-semibold tabular-nums text-foreground leading-none">
        {(positiveRate * 100).toFixed(0)}%
        <span className="text-[12px] font-normal text-muted-foreground ml-1.5">positive</span>
      </p>

      {/* Ratio bar */}
      <div className="mt-3 flex h-2 w-full overflow-hidden rounded-full bg-muted">
        {total > 0 && (
          <>
            <div
              className="h-full bg-emerald-500 transition-all"
              style={{ width: `${positiveRate * 100}%` }}
            />
            <div
              className="h-full bg-red-400 transition-all"
              style={{ width: `${(1 - positiveRate) * 100}%` }}
            />
          </>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
        <span className="text-emerald-600 dark:text-emerald-400 tabular-nums">
          {positiveCount} positive
        </span>
        <span className="text-red-500 tabular-nums">{negativeCount} negative</span>
      </div>
    </div>
  );
}
