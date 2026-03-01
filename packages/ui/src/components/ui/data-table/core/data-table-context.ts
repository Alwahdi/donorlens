'use client';

import { createContext, useContext } from 'react';
import type { DataTableInstance, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Context
// ---------------------------------------------------------------------------

const DataTableContext = createContext<DataTableInstance<any> | null>(null);

// ---------------------------------------------------------------------------
// Provider (re-exported as a value, used in the composed <DataTable>)
// ---------------------------------------------------------------------------

export const DataTableProvider = DataTableContext.Provider;

// ---------------------------------------------------------------------------
// Consumer hook
// ---------------------------------------------------------------------------

export function useDataTableContext<TData extends RowWithId>(): DataTableInstance<TData> {
  const ctx = useContext(DataTableContext);
  if (!ctx) {
    throw new Error('useDataTableContext must be used inside <DataTable>');
  }
  return ctx as DataTableInstance<TData>;
}
