'use client';

import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

type AccentColor =
  | 'blue'
  | 'emerald'
  | 'amber'
  | 'red'
  | 'violet'
  | 'slate'
  | 'rose'
  | 'cyan'
  | 'default';

const ACCENT_STYLES: Record<AccentColor, string> = {
  blue: 'border-l-blue-500',
  emerald: 'border-l-emerald-500',
  amber: 'border-l-amber-500',
  red: 'border-l-red-500',
  violet: 'border-l-violet-500',
  slate: 'border-l-slate-400',
  rose: 'border-l-rose-500',
  cyan: 'border-l-cyan-500',
  default: 'border-l-primary',
};

interface StatCardProps {
  title: string;
  value: string | number;
  /** @deprecated Use `accent` color instead */
  icon?: any;
  accent?: AccentColor;
  trend?: {
    value: number;
    label?: string;
  };
  subtitle?: string;
  className?: string;
  delay?: number;
}

export function StatCard({
  title,
  value,
  accent = 'default',
  trend,
  subtitle,
  className,
}: StatCardProps) {
  const isPositive = trend && trend.value > 0;
  const isNegative = trend && trend.value < 0;

  return (
    <div
      className={cn(
        'rounded-md border border-border/70 border-l-[3px] bg-card px-4 py-3.5',
        ACCENT_STYLES[accent],
        className
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
        {title}
      </p>

      <div className="mt-1.5 text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
        {value}
      </div>

      {(trend || subtitle) && (
        <div className="mt-2 flex items-center gap-2">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium',
                isPositive && 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400',
                isNegative && 'bg-red-500/10 text-red-600 dark:text-red-400',
                !isPositive && !isNegative && 'bg-muted text-muted-foreground'
              )}
            >
              {isPositive && <TrendingUp className="h-2.5 w-2.5" />}
              {isNegative && <TrendingDown className="h-2.5 w-2.5" />}
              {trend.value > 0 ? '+' : ''}
              {trend.value}%
            </span>
          )}
          {trend?.label && <span className="text-[11px] text-muted-foreground">{trend.label}</span>}
          {subtitle && !trend && (
            <span className="text-[11px] text-muted-foreground">{subtitle}</span>
          )}
        </div>
      )}
    </div>
  );
}
