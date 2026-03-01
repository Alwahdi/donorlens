'use client';

import { DatePicker, type DatePickerProps } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFnsV3';
import { FormControl, FormHelperText, type SxProps, type Theme } from '@mui/material';
import { useController, type Control, type FieldPath, type FieldValues } from 'react-hook-form';

export interface DateFieldProps<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
> extends Omit<DatePickerProps<Date>, 'value' | 'onChange'> {
  name: TName;
  control: Control<TFieldValues>;
  helperText?: string;
  required?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Date picker field integrated with react-hook-form
 */
export function DateField<
  TFieldValues extends FieldValues = FieldValues,
  TName extends FieldPath<TFieldValues> = FieldPath<TFieldValues>,
>({
  name,
  control,
  label,
  helperText,
  required,
  sx,
  ...props
}: DateFieldProps<TFieldValues, TName>) {
  const { field, fieldState } = useController({ name, control });
  const error = Boolean(fieldState.error);
  const errorMessage = fieldState.error?.message;

  return (
    <LocalizationProvider dateAdapter={AdapterDateFns}>
      <FormControl fullWidth error={error} required={required} sx={sx}>
        <DatePicker
          {...props}
          label={label}
          value={field.value ? new Date(field.value) : null}
          onChange={(date: Date | null) => field.onChange(date)}
          slotProps={{
            textField: {
              fullWidth: true,
              error,
              required,
            },
          }}
        />
        {(errorMessage || helperText) && (
          <FormHelperText>{errorMessage || helperText}</FormHelperText>
        )}
      </FormControl>
    </LocalizationProvider>
  );
}
