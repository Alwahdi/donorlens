'use client';

import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';
import { Input } from '../ui';

interface CurrencyFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  currency?: string;
}

const currencySymbols: Record<string, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '¥',
  CHF: 'CHF',
  CNY: '¥',
  INR: '₹',
  MXN: '$',
  BRL: 'R$',
};

export const CurrencyField = forwardRef<HTMLInputElement, CurrencyFieldProps>(
  ({ currency = 'USD', className, ...props }, ref) => {
    const symbol = currencySymbols[currency] || '$';

    return (
      <div className="relative group">
        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground transition-colors duration-150 group-focus-within:text-foreground">
          {symbol}
        </span>
        <Input
          {...props}
          ref={ref}
          type="number"
          step="0.01"
          min="0"
          className={cn('pl-8', className)}
        />
      </div>
    );
  }
);

CurrencyField.displayName = 'CurrencyField';
