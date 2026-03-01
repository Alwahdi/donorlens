'use client';

import { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';
import { Heart } from 'lucide-react';
import { useDashboardStatsQuery } from '@dl/api';
import { getImpactMetric, calculateImpact } from '@/lib/gamification';
import { formatCurrency } from '@/lib/format';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';

function AnimatedImpactNumber({ value }: { value: number }) {
  const spring = useSpring(0, { stiffness: 60, damping: 18 });
  const display = useTransform(spring, (v) => Math.round(v).toLocaleString());
  useEffect(() => {
    spring.set(value);
  }, [spring, value]);
  return <motion.span>{display}</motion.span>;
}

export function ImpactCardWidget() {
  const { dateRange } = useDashboardFilter();
  const { data: stats, isLoading } = useDashboardStatsQuery(dateRange);

  const impactMetric = getImpactMetric();
  const totalRevenue = stats?.revenue.thisMonth ?? 0;
  const impactCount = calculateImpact(totalRevenue, impactMetric);

  if (isLoading || totalRevenue === 0) return null;

  return (
    <div className="relative h-full overflow-hidden rounded-lg border border-primary/[0.18] bg-primary/[0.03] px-5 py-4">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-primary/[0.07] via-transparent to-transparent" />
      <div className="relative flex items-center gap-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Heart className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-primary/70 mb-1">
            Your Impact This Month
          </p>
          <p className="text-[14px] leading-snug text-foreground">
            <span className="font-semibold text-primary">{formatCurrency(totalRevenue)}</span>
            {' raised = '}
            <span className="font-bold text-foreground tabular-nums">
              <AnimatedImpactNumber value={impactCount} />
            </span>{' '}
            <span className="text-muted-foreground">{impactMetric.label}</span>
          </p>
        </div>
      </div>
    </div>
  );
}
