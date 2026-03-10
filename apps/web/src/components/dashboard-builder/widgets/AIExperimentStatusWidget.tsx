'use client';

import { useAIExperimentsQuery } from '@dl/api';
import { cn } from '@dl/ui/lib/utils';

export function AIExperimentStatusWidget() {
  const { data: experiments = [], isLoading } = useAIExperimentsQuery('running');

  if (isLoading) {
    return (
      <div className="h-full p-4">
        <div className="h-3 w-32 animate-pulse rounded bg-muted mb-3" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="h-4 animate-pulse rounded bg-muted" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="h-full p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-3">
        Running Experiments
        {experiments.length > 0 && (
          <span className="ml-1.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500/15 px-1 text-[10px] font-semibold tabular-nums text-violet-700 dark:text-violet-400">
            {experiments.length}
          </span>
        )}
      </p>

      {experiments.length === 0 ? (
        <p className="text-[12px] text-muted-foreground">No running experiments.</p>
      ) : (
        <div className="space-y-3">
          {experiments.slice(0, 5).map((exp) => (
            <div key={exp.id}>
              <div className="flex items-center justify-between mb-1">
                <span className="text-[11px] font-medium text-foreground truncate max-w-[160px]">
                  {exp.name}
                </span>
                <span className="text-[10px] tabular-nums text-muted-foreground capitalize">
                  {exp.experimentType}
                </span>
              </div>
              <p className="text-[10px] text-muted-foreground">
                {exp.variants.length} variants &middot; min {exp.minSampleSize} samples
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
