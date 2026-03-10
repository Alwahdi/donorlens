'use client';

import { useMemo, useState, useCallback, useRef } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  type SortingState,
  type ColumnFiltersState,
  type VisibilityState,
  type RowSelectionState,
  type PaginationState,
} from '@tanstack/react-table';
import type { DataTableProps, DataTableInstance, DataTableViewState, RowWithId } from '../types';
import { customFilterFns } from '../utils/filter-fns';
import { buildColumns, getRowId } from './create-data-table-config';
import { DEFAULT_PAGE_SIZE } from './constants';
import { useUrlState } from '../features/use-url-state';
import { decodeParamsToViewState } from '../utils/url-serializer';

// ---------------------------------------------------------------------------
// Read initial URL state (SSR-safe, runs once synchronously)
// ---------------------------------------------------------------------------

function readInitialUrlState(enabled: boolean, prefix: string): Partial<DataTableViewState> | null {
  if (!enabled || typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const state = decodeParamsToViewState(params, prefix);
  return Object.keys(state).length > 0 ? state : null;
}

// ---------------------------------------------------------------------------
// Main headless hook — orchestrates all features
// ---------------------------------------------------------------------------

export function useDataTable<TData extends RowWithId>(
  props: DataTableProps<TData>
): DataTableInstance<TData> {
  const urlEnabled = props.enableUrlState ?? false;
  const urlPrefix = props.urlStateKey ?? '';

  // Read URL state once for initial values
  const initialUrlState = useRef(readInitialUrlState(urlEnabled, urlPrefix));
  const urlInit = initialUrlState.current;

  // --- State ---
  const [sorting, setSorting] = useState<SortingState>(urlInit?.sorting ?? []);
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>(
    urlInit?.columnFilters ?? []
  );
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(
    urlInit?.columnVisibility ?? {}
  );
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [globalFilter, setGlobalFilter] = useState(
    urlInit?.globalFilter ?? props.globalFilter ?? ''
  );
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);

  const [pagination, setPagination] = useState<PaginationState>({
    pageIndex: urlInit?.pagination?.pageIndex ?? props.pagination?.pageIndex ?? 0,
    pageSize: urlInit?.pagination?.pageSize ?? props.pagination?.pageSize ?? DEFAULT_PAGE_SIZE,
  });

  // --- URL state sync ---
  useUrlState({
    enabled: urlEnabled,
    prefix: urlPrefix,
    viewState: {
      sorting,
      columnFilters,
      globalFilter,
      columnVisibility,
      columnOrder: [],
      pagination,
    },
  });

  // --- Columns (memoized with auto-generated selection + actions) ---
  const columns = useMemo(
    () => buildColumns(props),
    [props.columns, props.data, props.enableRowSelection, props.selectionMode, props.actions]
  );

  // --- Enable selection predicate ---
  const enableRowSelectionFn = useMemo(() => {
    if (typeof props.enableRowSelection === 'function') {
      return (row: { original: TData }) =>
        (props.enableRowSelection as (row: TData) => boolean)(row.original);
    }
    return props.enableRowSelection ?? false;
  }, [props.enableRowSelection]);

  // --- TanStack Table ---
  const table = useReactTable({
    data: props.data,
    columns,
    getRowId: (row) => getRowId(row),
    filterFns: customFilterFns,

    // State
    state: {
      sorting,
      columnFilters,
      columnVisibility,
      rowSelection,
      globalFilter,
      ...(props.pagination ? { pagination } : {}),
    },

    // State handlers
    onSortingChange: setSorting,
    onColumnFiltersChange: setColumnFilters,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    onGlobalFilterChange: (value) => {
      const v = typeof value === 'function' ? value(globalFilter) : value;
      setGlobalFilter(v);
      props.onGlobalFilterChange?.(v);
    },
    onPaginationChange: (updater) => {
      const newPagination = typeof updater === 'function' ? updater(pagination) : updater;
      setPagination(newPagination);
      props.onPaginationChange?.({
        pageIndex: newPagination.pageIndex,
        pageSize: newPagination.pageSize,
        pageSizeOptions: props.pagination?.pageSizeOptions,
      });
    },

    // Features
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    ...(props.pagination ? { getPaginationRowModel: getPaginationRowModel() } : {}),

    // Config
    enableRowSelection: enableRowSelectionFn,
    enableMultiSort: props.enableMultiSort ?? false,
    enableGlobalFilter: true,
    globalFilterFn: 'globalFuzzy',
    manualPagination: props.totalRows !== undefined,
    pageCount:
      props.totalRows !== undefined
        ? Math.ceil(props.totalRows / (props.pagination?.pageSize ?? DEFAULT_PAGE_SIZE))
        : undefined,
  });

  // --- Computed state ---
  const isFiltered = columnFilters.length > 0 || globalFilter !== '';
  const isEmpty = !props.loading && table.getRowModel().rows.length === 0;

  const selectedRows = useMemo(
    () =>
      Object.keys(rowSelection)
        .filter((id) => rowSelection[id])
        .map((id) => props.data.find((row) => String(row.id) === id))
        .filter(Boolean) as TData[],
    [rowSelection, props.data]
  );

  const selectedIds = useMemo(
    () => Object.keys(rowSelection).filter((id) => rowSelection[id]),
    [rowSelection]
  );

  // --- Imperative methods ---
  const clearAllFilters = useCallback(() => {
    setColumnFilters([]);
    setGlobalFilter('');
  }, []);

  const clearSelection = useCallback(() => {
    setRowSelection({});
  }, []);

  const selectAll = useCallback(() => {
    table.toggleAllPageRowsSelected(true);
  }, [table]);

  const resetView = useCallback(() => {
    setSorting([]);
    setColumnFilters([]);
    setColumnVisibility({});
    setGlobalFilter('');
    setPagination({ pageIndex: 0, pageSize: props.pagination?.pageSize ?? DEFAULT_PAGE_SIZE });
  }, [props.pagination?.pageSize]);

  // --- Return instance ---
  return {
    table,
    props,
    isFiltered,
    isEmpty,
    selectedRows,
    selectedIds,
    focusedRowId,
    clearAllFilters,
    clearSelection,
    selectAll,
    setFocusedRow: setFocusedRowId,
    resetView,
  };
}
