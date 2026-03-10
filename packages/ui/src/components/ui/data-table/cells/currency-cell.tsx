'use client';

import { cn } from '../../../../lib/utils';

interface CurrencyCellProps {
  amount: number | null | undefined;
  currency?: string;
  locale?: string;
  compact?: boolean;
  className?: string;
}

function formatCompact(amount: number, currency: string, locale: string): string {
  if (Math.abs(amount) >= 1_000_000) {
    return (
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 1,
      }).format(amount / 1_000_000) + 'M'
    );
  }
  if (Math.abs(amount) >= 1_000) {
    return (
      new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        maximumFractionDigits: 1,
      }).format(amount / 1_000) + 'K'
    );
  }
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
  }).format(amount);
}

export function CurrencyCell({
  amount,
  currency = 'USD',
  locale = 'en-US',
  compact = false,
  className,
}: CurrencyCellProps) {
  if (amount == null) {
    return (
      <span className={cn('block text-right tabular-nums text-muted-foreground', className)}>
        —
      </span>
    );
  }

  const formatted = compact
    ? formatCompact(amount, currency, locale)
    : new Intl.NumberFormat(locale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
      }).format(amount);

  return (
    <span className={cn('block text-right tabular-nums text-sm', className)}>{formatted}</span>
  );
}
