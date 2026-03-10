'use client';

import { cn } from '../../../../lib/utils';

interface ProgressCellProps {
  value: number;
  max?: number;
  showLabel?: boolean;
  colorThresholds?: { low: number; mid: number };
  className?: string;
}

export function ProgressCell({
  value,
  max = 100,
  showLabel = true,
  colorThresholds = { low: 25, mid: 50 },
  className,
}: ProgressCellProps) {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const rounded = Math.round(pct);

  let barColor: string;
  if (pct < colorThresholds.low) {
    barColor = 'bg-red-500';
  } else if (pct < colorThresholds.mid) {
    barColor = 'bg-amber-500';
  } else {
    barColor = 'bg-emerald-500';
  }

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
        <div
          className={cn('h-full rounded-full transition-all', barColor)}
          style={{ width: `${pct}%` }}
        />
      </div>
      {showLabel && (
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{rounded}%</span>
      )}
    </div>
  );
}
