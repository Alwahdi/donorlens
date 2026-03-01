// ---------------------------------------------------------------------------
// Editable cell
// ---------------------------------------------------------------------------

export interface EditableCell {
  rowId: string;
  columnId: string;
  value: unknown;
  originalValue: unknown;
  isEditing: boolean;
  isDirty: boolean;
  error?: string;
}

// ---------------------------------------------------------------------------
// Draft state (for optimistic updates)
// ---------------------------------------------------------------------------

export interface DraftState {
  /** Map of rowId -> columnId -> draft value */
  drafts: Map<string, Map<string, unknown>>;
  /** Whether there are unsaved changes */
  isDirty: boolean;
  /** Pending save promises */
  pendingSaves: Map<string, Promise<void>>;
}

// ---------------------------------------------------------------------------
// Cell validation
// ---------------------------------------------------------------------------

export interface CellValidation {
  rowId: string;
  columnId: string;
  isValid: boolean;
  error?: string;
}
