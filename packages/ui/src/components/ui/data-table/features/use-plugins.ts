'use client';

import { useEffect, useRef } from 'react';
import type { Table as TanStackTable } from '@tanstack/react-table';
import type { DataTablePlugin, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (24) Plugin registration & execution hook
// ---------------------------------------------------------------------------

export interface UsePluginsOptions<TData extends RowWithId> {
  plugins?: DataTablePlugin<TData>[];
  table: TanStackTable<TData> | null;
  data: TData[];
  selectedIds: Set<string>;
  focusedRowId: string | null;
}

export function usePlugins<TData extends RowWithId>(options: UsePluginsOptions<TData>): void {
  const { plugins = [], table, data, selectedIds, focusedRowId } = options;
  const initializedRef = useRef(new Set<string>());

  // Initialize plugins
  useEffect(() => {
    if (!table) return;
    for (const plugin of plugins) {
      if (!initializedRef.current.has(plugin.id)) {
        plugin.onInit?.({ table, data, selectedIds, focusedRowId });
        initializedRef.current.add(plugin.id);
      }
    }
  }, [table, plugins, data, selectedIds, focusedRowId]);

  // Call onRender
  useEffect(() => {
    if (!table) return;
    for (const plugin of plugins) {
      plugin.onRender?.({ table, data, selectedIds, focusedRowId });
    }
  });

  // Call onDataChange
  useEffect(() => {
    if (!table) return;
    for (const plugin of plugins) {
      plugin.onDataChange?.({ table, data, selectedIds, focusedRowId });
    }
  }, [table, data, plugins, selectedIds, focusedRowId]);

  // Call onSelectionChange
  useEffect(() => {
    if (!table) return;
    for (const plugin of plugins) {
      plugin.onSelectionChange?.({ table, data, selectedIds, focusedRowId });
    }
  }, [table, selectedIds, plugins, data, focusedRowId]);

  // Cleanup
  useEffect(() => {
    return () => {
      for (const plugin of plugins) {
        plugin.onDestroy?.();
      }
      initializedRef.current.clear();
    };
  }, [plugins]);
}
