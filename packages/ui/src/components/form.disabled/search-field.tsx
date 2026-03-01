'use client';

import {
  TextField,
  InputAdornment,
  IconButton,
  type TextFieldProps,
  type SxProps,
  type Theme,
} from '@mui/material';
import { Search as SearchIcon, Clear as ClearIcon } from '@mui/icons-material';
import { useState, useEffect, useCallback } from 'react';
import { useDebounce } from '../../hooks';

export interface SearchFieldProps extends Omit<TextFieldProps, 'value' | 'onChange'> {
  value?: string;
  onChange?: (value: string) => void;
  onSearch?: (value: string) => void;
  debounceMs?: number;
  clearable?: boolean;
  sx?: SxProps<Theme>;
}

/**
 * Search input field with debounce support
 */
export function SearchField({
  value: controlledValue,
  onChange,
  onSearch,
  debounceMs = 300,
  clearable = true,
  placeholder = 'Search...',
  ...props
}: SearchFieldProps) {
  const [internalValue, setInternalValue] = useState(controlledValue ?? '');

  // Update internal value when controlled value changes
  useEffect(() => {
    if (controlledValue !== undefined) {
      setInternalValue(controlledValue);
    }
  }, [controlledValue]);

  // Debounced search callback
  const debouncedValue = useDebounce(internalValue, debounceMs);

  useEffect(() => {
    onSearch?.(debouncedValue);
  }, [debouncedValue, onSearch]);

  const handleChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const newValue = event.target.value;
      setInternalValue(newValue);
      onChange?.(newValue);
    },
    [onChange]
  );

  const handleClear = useCallback(() => {
    setInternalValue('');
    onChange?.('');
    onSearch?.('');
  }, [onChange, onSearch]);

  return (
    <TextField
      {...props}
      value={internalValue}
      onChange={handleChange}
      placeholder={placeholder}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <SearchIcon color="action" fontSize="small" />
            </InputAdornment>
          ),
          endAdornment:
            clearable && internalValue ? (
              <InputAdornment position="end">
                <IconButton size="small" onClick={handleClear} edge="end" aria-label="Clear search">
                  <ClearIcon fontSize="small" />
                </IconButton>
              </InputAdornment>
            ) : undefined,
        },
      }}
    />
  );
}
