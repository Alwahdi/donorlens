import type { DataTableViewState, SavedView } from '../types';

// ---------------------------------------------------------------------------
// Serialize view state to JSON-safe object
// ---------------------------------------------------------------------------

export function serializeViewState(state: DataTableViewState): string {
  return JSON.stringify(state);
}

// ---------------------------------------------------------------------------
// Deserialize JSON string to view state
// ---------------------------------------------------------------------------

export function deserializeViewState(json: string): DataTableViewState | null {
  try {
    const parsed = JSON.parse(json) as DataTableViewState;
    // Validate required fields
    if (!parsed || typeof parsed !== 'object') return null;
    return {
      sorting: Array.isArray(parsed.sorting) ? parsed.sorting : [],
      columnFilters: Array.isArray(parsed.columnFilters) ? parsed.columnFilters : [],
      globalFilter: typeof parsed.globalFilter === 'string' ? parsed.globalFilter : '',
      columnVisibility: parsed.columnVisibility ?? {},
      columnOrder: Array.isArray(parsed.columnOrder) ? parsed.columnOrder : [],
      pagination: parsed.pagination ?? { pageIndex: 0, pageSize: 10 },
    };
  } catch (err) {
    console.warn('Failed to parse view state:', err);
    return null;
  }
}

// ---------------------------------------------------------------------------
// Create a saved view from current state
// ---------------------------------------------------------------------------

export function createSavedView(
  name: string,
  state: DataTableViewState,
  description?: string
): SavedView {
  return {
    id: crypto.randomUUID(),
    name,
    description,
    state,
    isPreset: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

// ---------------------------------------------------------------------------
// Compare two view states for equality
// ---------------------------------------------------------------------------

export function viewStatesEqual(a: DataTableViewState, b: DataTableViewState): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
