// ---------------------------------------------------------------------------
// Selection mode
// ---------------------------------------------------------------------------

export type SelectionMode = 'single' | 'multi';

// ---------------------------------------------------------------------------
// Range selection state (shift-click)
// ---------------------------------------------------------------------------

export interface RangeSelection {
  /** Anchor row ID (where shift-click started) */
  anchorId: string | null;
  /** Currently selected row IDs */
  selectedIds: Set<string>;
}

// ---------------------------------------------------------------------------
// Selection state
// ---------------------------------------------------------------------------

export interface SelectionState {
  mode: SelectionMode;
  selectedIds: Set<string>;
  anchorId: string | null;
}
