'use client';

import {
  Box,
  FormControl,
  FormHelperText,
  FormLabel,
  type SxProps,
  type Theme,
} from '@mui/material';
import type { ReactNode } from 'react';
import { InfoTooltip } from '../ui/info-tooltip';
import {
  useController,
  type Control,
  type FieldPath,
  type FieldValues,
  type ControllerRenderProps,
  type ControllerFieldState,
} from 'react-hook-form';

export interface FormFieldBaseProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> {
  name: TName;
  control: Control<TFieldValues>;
  label?: string;
  tooltip?: string | React.ReactNode;
  helperText?: string;
  required?: boolean;
  disabled?: boolean;
  sx?: SxProps<Theme>;
}

export interface FormFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends FormFieldBaseProps<TFieldValues, TName> {
  children: (props: {
    field: ControllerRenderProps<TFieldValues, TName>;
    fieldState: ControllerFieldState;
    error: boolean;
    errorMessage?: string;
  }) => ReactNode;
}

/**
 * Base form field wrapper that integrates with react-hook-form
 * Provides consistent label, helper text, and error handling
 */
export function FormField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  tooltip,
  helperText,
  required,
  disabled,
  sx,
  children,
}: FormFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control, disabled });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  return (
    <FormControl fullWidth error={error} disabled={disabled} required={required} sx={sx}>
      {label && (
        <FormLabel
          sx={{
            mb: 0.5,
            fontSize: '0.875rem',
            fontWeight: 500,
            color: error ? 'error.main' : 'text.secondary',
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
          }}
        >
          {label}
          {tooltip && <InfoTooltip content={tooltip} size="sm" />}
          {required && (
            <Box component="span" sx={{ color: 'error.main', ml: 0.5 }}>
              *
            </Box>
          )}
        </FormLabel>
      )}
      {children({ field, fieldState, error, errorMessage })}
      {(errorMessage || helperText) && (
        <FormHelperText error={error}>{errorMessage || helperText}</FormHelperText>
      )}
    </FormControl>
  );
}
