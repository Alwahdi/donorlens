'use client';

import { Sparkles } from 'lucide-react';

type BannerColor = 'primary' | 'amber' | 'emerald' | 'rose';

interface AiInsightBannerProps {
  children: React.ReactNode;
  color?: BannerColor;
  label?: string;
}

const COLORS: Record<
  BannerColor,
  {
    border: string;
    bg: string;
    gradient: string;
    iconBg: string;
    icon: string;
    label: string;
  }
> = {
  primary: {
    border: 'border-primary/[0.18]',
    bg: 'bg-primary/[0.03]',
    gradient: 'from-primary/[0.06]',
    iconBg: 'bg-primary/10',
    icon: 'text-primary',
    label: 'text-primary/80',
  },
  amber: {
    border: 'border-amber-500/[0.22]',
    bg: 'bg-amber-500/[0.03]',
    gradient: 'from-amber-500/[0.06]',
    iconBg: 'bg-amber-500/10',
    icon: 'text-amber-600 dark:text-amber-400',
    label: 'text-amber-700 dark:text-amber-400',
  },
  emerald: {
    border: 'border-emerald-500/[0.22]',
    bg: 'bg-emerald-500/[0.03]',
    gradient: 'from-emerald-500/[0.06]',
    iconBg: 'bg-emerald-500/10',
    icon: 'text-emerald-600 dark:text-emerald-400',
    label: 'text-emerald-700 dark:text-emerald-400',
  },
  rose: {
    border: 'border-rose-500/[0.22]',
    bg: 'bg-rose-500/[0.03]',
    gradient: 'from-rose-500/[0.06]',
    iconBg: 'bg-rose-500/10',
    icon: 'text-rose-600 dark:text-rose-400',
    label: 'text-rose-700 dark:text-rose-400',
  },
};

export function AiInsightBanner({
  children,
  color = 'primary',
  label = 'AI Insight',
}: AiInsightBannerProps) {
  const c = COLORS[color];
  return (
    <div className={`relative overflow-hidden rounded-lg border ${c.border} ${c.bg} px-4 py-3`}>
      <div
        className={`pointer-events-none absolute inset-0 bg-gradient-to-r ${c.gradient} via-transparent to-transparent`}
      />
      <div className="relative flex items-start gap-3">
        <div
          className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${c.iconBg}`}
        >
          <Sparkles className={`h-3.5 w-3.5 ${c.icon}`} />
        </div>
        <div className="flex-1 min-w-0">
          <p className={`text-[11px] font-semibold uppercase tracking-[0.06em] ${c.label} mb-0.5`}>
            {label}
          </p>
          <div className="text-[12px] leading-relaxed text-muted-foreground">{children}</div>
        </div>
      </div>
    </div>
  );
}
