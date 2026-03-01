'use client';

import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';

export interface DateRange {
  from?: string;
  to?: string;
}

interface DashboardFilterContextValue {
  dateRange: DateRange;
  setDateRange: (range: DateRange) => void;
  clearFilters: () => void;
}

const DashboardFilterContext = createContext<DashboardFilterContextValue | null>(null);

export function DashboardFilterProvider({ children }: { children: ReactNode }) {
  const [dateRange, setDateRange] = useState<DateRange>({});

  const clearFilters = useCallback(() => {
    setDateRange({});
  }, []);

  return (
    <DashboardFilterContext.Provider value={{ dateRange, setDateRange, clearFilters }}>
      {children}
    </DashboardFilterContext.Provider>
  );
}

export function useDashboardFilter() {
  const ctx = useContext(DashboardFilterContext);
  if (!ctx) throw new Error('useDashboardFilter must be used within DashboardFilterProvider');
  return ctx;
}
