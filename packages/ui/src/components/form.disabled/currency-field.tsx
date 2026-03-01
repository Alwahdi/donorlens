'use client';

import { TextField, InputAdornment, type TextFieldProps } from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';
import { useCallback } from 'react';

const CURRENCY_SYMBOLS: Record<string, string> = {
  USD: '$',
  EUR: '\u20AC',
  GBP: '\u00A3',
  CAD: 'C$',
  AUD: 'A$',
  JPY: '\u00A5',
  CHF: 'CHF',
  CNY: '\u00A5',
  INR: '\u20B9',
  MXN: '$',
  BRL: 'R$',
};

export interface CurrencyFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<TextFieldProps, 'name' | 'value' | 'onChange' | 'error' | 'type'> {
  name: TName;
  control: Control<TFieldValues>;
  currency?: string;
  min?: number;
  max?: number;
  step?: number;
}

/**
 * Currency input field with symbol prefix, integrated with react-hook-form
 */
export function CurrencyField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  currency = 'USD',
  min = 0,
  max,
  step = 0.01,
  helperText,
  ...props
}: CurrencyFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  const symbol = CURRENCY_SYMBOLS[currency] || '$';

  // Format the display value
  const formatValue = useCallback((value: number | string | null | undefined): string => {
    if (value === null || value === undefined || value === '') return '';
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return '';
    return num.toString();
  }, []);

  // Parse input value to number
  const parseValue = useCallback((value: string): number | null => {
    if (!value || value === '') return null;
    const num = parseFloat(value);
    return isNaN(num) ? null : num;
  }, []);

  return (
    <TextField
      {...props}
      {...field}
      type="number"
      value={formatValue(field.value)}
      onChange={(e) => {
        const parsed = parseValue(e.target.value);
        field.onChange(parsed);
      }}
      error={error}
      helperText={errorMessage || helperText}
      slotProps={{
        input: {
          startAdornment: <InputAdornment position="start">{symbol}</InputAdornment>,
          inputProps: {
            min,
            max,
            step,
          },
        },
      }}
    />
  );
}
