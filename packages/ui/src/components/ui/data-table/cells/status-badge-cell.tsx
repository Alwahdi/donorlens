'use client';

import { cn } from '../../../../lib/utils';

const DEFAULT_COLOR_MAP: Record<string, string> = {
  active: 'green',
  completed: 'green',
  success: 'green',
  paid: 'green',
  pending: 'yellow',
  draft: 'yellow',
  processing: 'yellow',
  inactive: 'red',
  cancelled: 'red',
  failed: 'red',
  rejected: 'red',
  lapsed: 'gray',
  archived: 'gray',
};

const DOT_COLORS: Record<string, string> = {
  green: 'bg-emerald-500',
  yellow: 'bg-amber-500',
  red: 'bg-red-500',
  gray: 'bg-gray-400',
};

const PILL_COLORS: Record<string, string> = {
  green: 'bg-emerald-50 text-emerald-700',
  yellow: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-700',
  gray: 'bg-gray-100 text-gray-600',
};

interface StatusBadgeCellProps {
  status: string;
  colorMap?: Record<string, string>;
  variant?: 'dot' | 'pill';
  className?: string;
}

export function StatusBadgeCell({
  status,
  colorMap,
  variant = 'dot',
  className,
}: StatusBadgeCellProps) {
  const merged = { ...DEFAULT_COLOR_MAP, ...colorMap };
  const color = merged[status.toLowerCase()] ?? 'gray';
  const label = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();

  if (variant === 'pill') {
    return (
      <span
        className={cn(
          'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
          PILL_COLORS[color] ?? PILL_COLORS.gray,
          className
        )}
      >
        {label}
      </span>
    );
  }

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-sm', className)}>
      <span
        className={cn('h-1.5 w-1.5 shrink-0 rounded-full', DOT_COLORS[color] ?? DOT_COLORS.gray)}
      />
      {label}
    </span>
  );
}
