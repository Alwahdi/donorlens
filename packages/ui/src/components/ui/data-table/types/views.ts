import type { DataTableViewState } from './core';

// ---------------------------------------------------------------------------
// Saved view
// ---------------------------------------------------------------------------

export interface SavedView {
  id: string;
  name: string;
  description?: string;
  /** Serialized view state */
  state: DataTableViewState;
  /** Whether this is a built-in preset (not user-editable) */
  isPreset?: boolean;
  /** Creation timestamp */
  createdAt?: string;
  /** Last modified timestamp */
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// View preset (pre-defined filter/sort combinations)
// ---------------------------------------------------------------------------

export interface ViewPreset {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  state: Partial<DataTableViewState>;
}
