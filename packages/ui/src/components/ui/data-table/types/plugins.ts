import type { Table as TanStackTable } from '@tanstack/react-table';
import type { RowWithId } from './core';

// ---------------------------------------------------------------------------
// Plugin context — what plugins receive
// ---------------------------------------------------------------------------

export interface PluginContext<TData extends RowWithId> {
  table: TanStackTable<TData>;
  data: TData[];
  selectedIds: Set<string>;
  focusedRowId: string | null;
}

// ---------------------------------------------------------------------------
// Plugin definition
// ---------------------------------------------------------------------------

export interface DataTablePlugin<TData extends RowWithId> {
  /** Unique plugin identifier */
  id: string;
  /** Human-readable name */
  name: string;
  /** Called when the table initializes */
  onInit?: (context: PluginContext<TData>) => void;
  /** Called on every render */
  onRender?: (context: PluginContext<TData>) => void;
  /** Called when data changes */
  onDataChange?: (context: PluginContext<TData>) => void;
  /** Called when selection changes */
  onSelectionChange?: (context: PluginContext<TData>) => void;
  /** Cleanup function */
  onDestroy?: () => void;
}
