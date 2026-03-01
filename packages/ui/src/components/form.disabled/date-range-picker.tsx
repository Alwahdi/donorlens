'use client';

/**
 * DateRangePicker Component
 *
 * Select a date range (start and end date).
 * Useful for filtering data by date range, event dates, campaign duration, etc.
 *
 * Features:
 * - Start and end date selection
 * - Validation (end >= start)
 * - Presets (Today, Last 7 days, Last 30 days, etc.)
 * - Keyboard navigation
 * - Accessible
 *
 * Usage:
 * ```tsx
 * <DateRangePicker
 *   value={{ from: startDate, to: endDate }}
 *   onChange={({ from, to }) => {
 *     setStartDate(from);
 *     setEndDate(to);
 *   }}
 * />
 * ```
 */

import { useState } from 'react';
import { format } from 'date-fns';
import { Calendar as CalendarIcon } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Calendar } from '../ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

// =============================================================================
// Types
// =============================================================================

export interface DateRange {
  from?: Date;
  to?: Date;
}

export interface DateRangePickerProps {
  /**
   * Current date range value
   */
  value?: DateRange;

  /**
   * Called when date range changes
   */
  onChange?: (range: DateRange) => void;

  /**
   * Placeholder text
   */
  placeholder?: string;

  /**
   * Disabled state
   */
  disabled?: boolean;

  /**
   * Show preset options
   */
  showPresets?: boolean;

  /**
   * Custom presets
   */
  presets?: Array<{
    label: string;
    range: DateRange;
  }>;

  /**
   * CSS class name
   */
  className?: string;
}

// =============================================================================
// Default Presets
// =============================================================================

const DEFAULT_PRESETS = [
  {
    label: 'Today',
    range: {
      from: new Date(),
      to: new Date(),
    },
  },
  {
    label: 'Last 7 days',
    range: {
      from: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      to: new Date(),
    },
  },
  {
    label: 'Last 30 days',
    range: {
      from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
      to: new Date(),
    },
  },
  {
    label: 'Last 90 days',
    range: {
      from: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
      to: new Date(),
    },
  },
  {
    label: 'This month',
    range: {
      from: new Date(new Date().getFullYear(), new Date().getMonth(), 1),
      to: new Date(),
    },
  },
  {
    label: 'Last month',
    range: {
      from: new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1),
      to: new Date(new Date().getFullYear(), new Date().getMonth(), 0),
    },
  },
];

// =============================================================================
// Component
// =============================================================================

export function DateRangePicker({
  value,
  onChange,
  placeholder = 'Pick a date range',
  disabled = false,
  showPresets = true,
  presets = DEFAULT_PRESETS,
  className,
}: DateRangePickerProps) {
  const [open, setOpen] = useState(false);

  const handleSelect = (range: DateRange | undefined) => {
    if (onChange && range) {
      onChange(range);
    }
  };

  const handlePresetSelect = (presetLabel: string) => {
    const preset = presets.find((p) => p.label === presetLabel);
    if (preset && onChange) {
      onChange(preset.range);
      setOpen(false);
    }
  };

  const formatDateRange = () => {
    if (!value?.from) {
      return <span className="text-muted-foreground">{placeholder}</span>;
    }

    if (value.from && !value.to) {
      return format(value.from, 'LLL dd, y');
    }

    if (value.from && value.to) {
      return `${format(value.from, 'LLL dd, y')} - ${format(value.to, 'LLL dd, y')}`;
    }

    return <span className="text-muted-foreground">{placeholder}</span>;
  };

  return (
    <div className={cn('grid gap-2', className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            id="date-range"
            variant="outline"
            className={cn(
              'w-full justify-start text-left font-normal',
              !value && 'text-muted-foreground'
            )}
            disabled={disabled}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {formatDateRange()}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <div className="flex">
            {/* Presets */}
            {showPresets && (
              <div className="border-r p-3 space-y-1">
                <p className="text-sm font-medium mb-2">Presets</p>
                <Select onValueChange={handlePresetSelect}>
                  <SelectTrigger className="w-[160px]">
                    <SelectValue placeholder="Select preset" />
                  </SelectTrigger>
                  <SelectContent>
                    {presets.map((preset) => (
                      <SelectItem key={preset.label} value={preset.label}>
                        {preset.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Calendar */}
            <div className="p-3">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={value?.from}
                selected={value as any}
                onSelect={handleSelect}
                numberOfMonths={2}
              />
            </div>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
