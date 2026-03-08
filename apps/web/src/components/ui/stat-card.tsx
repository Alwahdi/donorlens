'use client';

import { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

type AccentColor = 'blue' | 'emerald' | 'amber' | 'red' | 'violet' | 'slate' | 'rose' | 'cyan' | 'default';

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

function AnimatedNumber({ value }: { value: number }) {
  const spring = useSpring(0, { stiffness: 75, damping: 15 });
  const display = useTransform(spring, (current) => Math.round(current).toLocaleString());

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  return <motion.span>{display}</motion.span>;
}

export function StatCard({
  title,
  value,
  accent = 'default',
  trend,
  subtitle,
  className,
  delay = 0,
}: StatCardProps) {
  const isPositive = trend && trend.value > 0;
  const isNegative = trend && trend.value < 0;
  const numericValue =
    typeof value === 'string' ? parseFloat(value.replace(/[^0-9.-]/g, '')) : value;
  const shouldAnimate = !isNaN(numericValue);

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'group relative rounded-lg border border-border/70 border-l-[3px] bg-card px-4 py-3.5 transition-all duration-200 hover:border-border hover:bg-accent/30 hover:shadow-sm',
        ACCENT_STYLES[accent],
        className
      )}
    >
      <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-muted-foreground">
        {title}
      </p>

      <div className="mt-1.5 text-[22px] font-semibold tracking-tight text-foreground tabular-nums leading-none">
        {shouldAnimate ? (
          typeof value === 'string' && value.includes('$') ? (
            <>
              $<AnimatedNumber value={numericValue} />
            </>
          ) : (
            <AnimatedNumber value={numericValue} />
          )
        ) : (
          value
        )}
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
    </motion.div>
  );
}
