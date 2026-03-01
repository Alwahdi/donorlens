'use client';

/**
 * AsyncSelect Component
 *
 * Searchable select component with async data loading.
 * Perfect for dropdowns with large datasets (contacts, campaigns, etc.)
 *
 * Features:
 * - Async data loading with debounced search
 * - Loading state
 * - Empty state
 * - Keyboard navigation
 * - Accessible (ARIA)
 * - Customizable rendering
 *
 * Usage:
 * ```tsx
 * <AsyncSelect
 *   value={selectedContact?.id}
 *   onChange={(value) => setSelectedContact(value)}
 *   loadOptions={async (search) => contacts.filter(...)}
 *   getOptionLabel={(contact) => `${contact.firstName} ${contact.lastName}`}
 *   getOptionValue={(contact) => contact.id}
 *   placeholder="Select contact..."
 * />
 * ```
 */

import { useState, useMemo, useEffect } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { useDebounce } from '../../hooks/use-debounce';

// =============================================================================
// Types
// =============================================================================

export interface AsyncSelectProps<TOption = any> {
  /**
   * Current selected value
   */
  value?: string | null;

  /**
   * Called when value changes
   */
  onChange: (value: string | null, option: TOption | null) => void;

  /**
   * Function to load options (can be async)
   * Receives search query and should return array of options
   */
  loadOptions: (search: string) => Promise<TOption[]> | TOption[];

  /**
   * Get display label from option
   */
  getOptionLabel: (option: TOption) => string;

  /**
   * Get value from option
   */
  getOptionValue: (option: TOption) => string;

  /**
   * Placeholder text
   */
  placeholder?: string;

  /**
   * Empty state message
   */
  emptyMessage?: string;

  /**
   * Loading message
   */
  loadingMessage?: string;

  /**
   * Debounce delay in ms (default: 300)
   */
  debounceMs?: number;

  /**
   * Disabled state
   */
  disabled?: boolean;

  /**
   * Custom render for option
   */
  renderOption?: (option: TOption) => React.ReactNode;

  /**
   * Custom render for selected value
   */
  renderValue?: (option: TOption) => React.ReactNode;

  /**
   * Additional actions above the list (e.g., "Create new")
   */
  actions?: React.ReactNode;

  /**
   * CSS class name
   */
  className?: string;
}

// =============================================================================
// Component
// =============================================================================

export function AsyncSelect<TOption = any>({
  value,
  onChange,
  loadOptions,
  getOptionLabel,
  getOptionValue,
  placeholder = 'Select...',
  emptyMessage = 'No results found',
  loadingMessage = 'Loading...',
  debounceMs = 300,
  disabled = false,
  renderOption,
  renderValue,
  actions,
  className,
}: AsyncSelectProps<TOption>) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [options, setOptions] = useState<TOption[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  const debouncedSearch = useDebounce(search, debounceMs);

  // Load options when search changes
  useEffect(() => {
    const load = async () => {
      setIsLoading(true);
      try {
        const results = await loadOptions(debouncedSearch);
        setOptions(results);
      } catch (error) {
        console.error('Failed to load options:', error);
        setOptions([]);
      } finally {
        setIsLoading(false);
      }
    };

    load();
  }, [debouncedSearch, loadOptions]);

  // Find selected option
  const selectedOption = useMemo(() => {
    if (!value) return null;
    return options.find((opt) => getOptionValue(opt) === value) ?? null;
  }, [value, options, getOptionValue]);

  const handleSelect = (option: TOption) => {
    const optionValue = getOptionValue(option);
    onChange(optionValue === value ? null : optionValue, option);
    setOpen(false);
  };

  const getDisplayText = () => {
    if (selectedOption) {
      if (renderValue) {
        return renderValue(selectedOption);
      }
      return getOptionLabel(selectedOption);
    }
    return placeholder;
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            'w-full justify-between',
            !selectedOption && 'text-muted-foreground',
            className
          )}
          disabled={disabled}
        >
          <span className="truncate">{getDisplayText()}</span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command shouldFilter={false}>
          {/* Actions */}
          {actions && <div className="border-b">{actions}</div>}

          {/* Search input */}
          <CommandInput placeholder="Search..." value={search} onValueChange={setSearch} />

          <CommandList className="max-h-[200px]">
            {/* Loading state */}
            {isLoading && (
              <div className="py-6 text-center text-sm text-muted-foreground">{loadingMessage}</div>
            )}

            {/* Empty state */}
            {!isLoading && options.length === 0 && <CommandEmpty>{emptyMessage}</CommandEmpty>}

            {/* Options */}
            {!isLoading && options.length > 0 && (
              <CommandGroup>
                {options.map((option) => {
                  const optionValue = getOptionValue(option);
                  const isSelected = value === optionValue;

                  return (
                    <CommandItem
                      key={optionValue}
                      value={optionValue}
                      onSelect={() => handleSelect(option)}
                    >
                      <Check
                        className={cn('mr-2 h-4 w-4', isSelected ? 'opacity-100' : 'opacity-0')}
                      />
                      {renderOption ? renderOption(option) : getOptionLabel(option)}
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
