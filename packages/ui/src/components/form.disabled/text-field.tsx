'use client';

import { TextField as MuiTextField, type TextFieldProps as MuiTextFieldProps } from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export interface TextFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<MuiTextFieldProps, 'name' | 'value' | 'onChange' | 'error'> {
  name: TName;
  control: Control<TFieldValues>;
}

/**
 * Text input field integrated with react-hook-form
 */
export function TextField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({ name, control, helperText, ...props }: TextFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  return (
    <MuiTextField
      {...props}
      {...field}
      value={field.value ?? ''}
      error={error}
      helperText={errorMessage || helperText}
    />
  );
}
