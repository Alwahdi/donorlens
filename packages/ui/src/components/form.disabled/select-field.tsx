'use client';

import {
  FormControl,
  FormHelperText,
  InputLabel,
  MenuItem,
  Select,
  type SelectProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export interface SelectOption {
  value: string | number;
  label: string;
  disabled?: boolean;
}

export interface SelectFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<SelectProps, 'name' | 'value' | 'onChange' | 'error'> {
  name: TName;
  control: Control<TFieldValues>;
  options: SelectOption[];
  helperText?: string;
  sx?: SxProps<Theme>;
  placeholder?: string;
}

/**
 * Select dropdown field integrated with react-hook-form
 */
export function SelectField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  options,
  helperText,
  placeholder,
  required,
  sx,
  ...props
}: SelectFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  const labelId = `${name}-label`;

  return (
    <FormControl fullWidth error={error} required={required} sx={sx}>
      {label && <InputLabel id={labelId}>{label}</InputLabel>}
      <Select
        {...props}
        {...field}
        labelId={labelId}
        label={label}
        value={field.value ?? ''}
        displayEmpty={Boolean(placeholder)}
      >
        {placeholder && (
          <MenuItem value="" disabled>
            <em>{placeholder}</em>
          </MenuItem>
        )}
        {options.map((option) => (
          <MenuItem key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
      {(errorMessage || helperText) && (
        <FormHelperText>{errorMessage || helperText}</FormHelperText>
      )}
    </FormControl>
  );
}
