'use client';

import { useMemo } from 'react';
import type { ColumnDef } from '@tanstack/react-table';
import type { RowWithId, TypedColumnMeta } from '../types';
import { resolveColumnMeta } from '../utils/column-type-utils';

// ---------------------------------------------------------------------------
// (20) Metadata flags per column hook
// ---------------------------------------------------------------------------

export interface ResolvedColumnMeta {
  columnId: string;
  filterable: boolean;
  searchable: boolean;
  sortable: boolean;
  filterType: string;
  meta: TypedColumnMeta | undefined;
}

export interface UseColumnMetadataOptions<TData extends RowWithId> {
  columns: ColumnDef<TData, unknown>[];
}

export interface UseColumnMetadataReturn {
  columnMetas: ResolvedColumnMeta[];
  getColumnMeta: (columnId: string) => ResolvedColumnMeta | undefined;
  filterableColumns: ResolvedColumnMeta[];
  searchableColumns: ResolvedColumnMeta[];
}

export function useColumnMetadata<TData extends RowWithId>(
  options: UseColumnMetadataOptions<TData>
): UseColumnMetadataReturn {
  const columnMetas = useMemo(
    () =>
      options.columns.map((col) => {
        const meta = col.meta as TypedColumnMeta | undefined;
        const resolved = resolveColumnMeta(meta);
        const columnId =
          'accessorKey' in col && typeof col.accessorKey === 'string'
            ? col.accessorKey
            : (col.id ?? '');

        return {
          columnId,
          ...resolved,
          meta,
        };
      }),
    [options.columns]
  );

  const getColumnMeta = useMemo(
    () => (columnId: string) => columnMetas.find((m) => m.columnId === columnId),
    [columnMetas]
  );

  const filterableColumns = useMemo(() => columnMetas.filter((m) => m.filterable), [columnMetas]);

  const searchableColumns = useMemo(() => columnMetas.filter((m) => m.searchable), [columnMetas]);

  return { columnMetas, getColumnMeta, filterableColumns, searchableColumns };
}
