'use client';

import { useId } from 'react';
import { cn } from '@dl/ui/lib/utils';
import type { SparklinePoint } from '@/lib/campaign-nlp';

export function DonationSparkline({
  data,
  className,
}: {
  data: SparklinePoint[];
  className?: string;
}) {
  const gradientId = useId();

  if (data.length < 2) return null;

  const max = Math.max(...data.map((d) => d.amount), 1);
  const w = 400;
  const h = 56;
  const pad = 2;

  const points = data
    .map((d, i) => {
      const x = pad + (i / (data.length - 1)) * (w - pad * 2);
      const y = h - pad - (d.amount / max) * (h - pad * 2);
      return `${x},${y}`;
    })
    .join(' ');

  const areaPath =
    `M${pad},${h - pad} ` +
    data
      .map((d, i) => {
        const x = pad + (i / (data.length - 1)) * (w - pad * 2);
        const y = h - pad - (d.amount / max) * (h - pad * 2);
        return `L${x},${y}`;
      })
      .join(' ') +
    ` L${w - pad},${h - pad} Z`;

  const peakIdx = data.reduce((best, d, i) => (d.amount > data[best].amount ? i : best), 0);
  const peakX = pad + (peakIdx / (data.length - 1)) * (w - pad * 2);
  const peakY = h - pad - (data[peakIdx].amount / max) * (h - pad * 2);

  return (
    <div className={cn('relative', className)}>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-14" preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.15" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradientId})`} className="text-primary" />
        <polyline
          points={points}
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="text-primary"
        />
        {data[peakIdx].amount > 0 && (
          <circle cx={peakX} cy={peakY} r="2.5" fill="currentColor" className="text-primary" />
        )}
      </svg>
      <div className="flex justify-between text-[9px] text-muted-foreground/50 mt-0.5">
        <span>{data.length}d ago</span>
        <span>Today</span>
      </div>
    </div>
  );
}
