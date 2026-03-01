'use client';

import { DateRangePicker } from '@dl/ui/components/ui/date-picker';
import { Button } from '@dl/ui/components/ui/button';
import { X } from 'lucide-react';
import { useDashboardFilter } from './contexts/DashboardFilterContext';

export function DashboardFilterBar() {
  const { dateRange, setDateRange, clearFilters } = useDashboardFilter();

  const hasFilters = dateRange.from || dateRange.to;

  return (
    <div className="flex items-center gap-2">
      <DateRangePicker
        dateRange={
          dateRange.from
            ? { from: new Date(dateRange.from), to: dateRange.to ? new Date(dateRange.to) : undefined }
            : undefined
        }
        onSelect={(range) => {
          setDateRange({
            from: range?.from?.toISOString(),
            to: range?.to?.toISOString(),
          });
        }}
        placeholder="Filter by date"
      />

      {hasFilters && (
        <Button variant="ghost" size="icon-xs" onClick={clearFilters}>
          <X className="h-3.5 w-3.5" />
        </Button>
      )}
    </div>
  );
}
