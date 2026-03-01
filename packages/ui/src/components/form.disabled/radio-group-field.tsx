'use client';

import {
  FormControl,
  FormControlLabel,
  FormHelperText,
  FormLabel,
  Radio,
  RadioGroup,
  type RadioGroupProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export interface RadioOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface RadioGroupFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<RadioGroupProps, 'name' | 'value' | 'onChange'> {
  name: TName;
  control: Control<TFieldValues>;
  label?: string;
  options: RadioOption[];
  helperText?: string;
  required?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Radio button group integrated with react-hook-form
 */
export function RadioGroupField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  options,
  helperText,
  required,
  sx,
  row,
  ...props
}: RadioGroupFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  return (
    <FormControl error={error} required={required} sx={sx}>
      {label && <FormLabel>{label}</FormLabel>}
      <RadioGroup
        {...props}
        {...field}
        value={field.value ?? ''}
        onChange={(e) => field.onChange(e.target.value)}
        row={row}
      >
        {options.map((option) => (
          <FormControlLabel
            key={option.value}
            value={option.value}
            control={<Radio />}
            label={option.label}
            disabled={option.disabled}
          />
        ))}
      </RadioGroup>
      {(errorMessage || helperText) && (
        <FormHelperText>{errorMessage || helperText}</FormHelperText>
      )}
    </FormControl>
  );
}
