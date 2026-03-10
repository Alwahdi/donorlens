'use client';

import { cn } from '../../../../lib/utils';

interface DateCellProps {
  date: string | Date | null | undefined;
  format?: 'relative' | 'short' | 'long';
  className?: string;
}

function formatRelative(date: Date): string {
  const now = Date.now();
  const diff = now - date.getTime();
  const absDiff = Math.abs(diff);
  const past = diff > 0;

  const seconds = Math.floor(absDiff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  const months = Math.floor(days / 30);
  const years = Math.floor(days / 365);

  const wrap = (n: number, unit: string) => {
    const label = n === 1 ? unit : unit + 's';
    return past ? `${n} ${label} ago` : `in ${n} ${label}`;
  };

  if (seconds < 60) return past ? 'just now' : 'in a moment';
  if (minutes < 60) return wrap(minutes, 'minute');
  if (hours < 24) return wrap(hours, 'hour');
  if (days < 30) return wrap(days, 'day');
  if (months < 12) return wrap(months, 'month');
  return wrap(years, 'year');
}

function formatShort(date: Date): string {
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

function formatLong(date: Date): string {
  return date.toLocaleString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function DateCell({ date, format = 'short', className }: DateCellProps) {
  if (date == null) {
    return <span className={cn('text-muted-foreground', className)}>—</span>;
  }

  const d = typeof date === 'string' ? new Date(date) : date;
  const iso = d.toISOString();

  let display: string;
  switch (format) {
    case 'relative':
      display = formatRelative(d);
      break;
    case 'long':
      display = formatLong(d);
      break;
    default:
      display = formatShort(d);
  }

  return (
    <span title={iso} className={cn('text-sm', className)}>
      {display}
    </span>
  );
}
