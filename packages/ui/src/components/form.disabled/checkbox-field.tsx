'use client';

import {
  Checkbox,
  FormControl,
  FormControlLabel,
  FormHelperText,
  type CheckboxProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export interface CheckboxFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<CheckboxProps, 'name' | 'checked' | 'onChange'> {
  name: TName;
  control: Control<TFieldValues>;
  label: string;
  helperText?: string;
  sx?: SxProps<Theme>;
}

/**
 * Checkbox field integrated with react-hook-form
 */
export function CheckboxField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ name, control, label, helperText, sx, ...props }: CheckboxFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  return (
    <FormControl error={error} sx={sx}>
      <FormControlLabel
        control={
          <Checkbox
            {...props}
            {...field}
            checked={Boolean(field.value)}
            onChange={(e) => field.onChange(e.target.checked)}
          />
        }
        label={label}
      />
      {(errorMessage || helperText) && (
        <FormHelperText>{errorMessage || helperText}</FormHelperText>
      )}
    </FormControl>
  );
}
