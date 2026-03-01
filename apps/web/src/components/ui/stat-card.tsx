'use client';

import { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { LucideIcon, TrendingUp, TrendingDown } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface StatCardProps {
  title: string;
  value: string | number;
  icon?: LucideIcon;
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
  icon: Icon,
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
        'group relative rounded-lg border border-border/70 bg-card p-4 transition-colors hover:border-border',
        className
      )}
    >
      {/* Top row: label + icon */}
      <div className="mb-3 flex items-center justify-between">
        <p className="text-[12px] font-medium text-muted-foreground">{title}</p>
        {Icon && (
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/8 text-primary ring-1 ring-primary/10 transition-colors group-hover:bg-primary/12">
            <Icon className="h-3.5 w-3.5" />
          </div>
        )}
      </div>

      {/* Value */}
      <div className="mb-1.5 text-[22px] font-semibold tracking-tight text-foreground tabular-nums">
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

      {/* Bottom row: trend chip + subtitle */}
      <div className="flex items-center gap-2">
        {trend && (
          <span
            className={cn(
              'inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-medium',
              isPositive && 'bg-success/10 text-success',
              isNegative && 'bg-destructive/10 text-destructive',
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
    </motion.div>
  );
}
