import type { DataTableDensity } from '../types';

// ---------------------------------------------------------------------------
// Default configuration values
// ---------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 10;
export const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
export const DEFAULT_LOADING_ROWS = 5;
export const DEFAULT_MAX_MULTI_SORT_COLUMNS = 3;
export const DEFAULT_DENSITY: DataTableDensity = 'compact';

// ---------------------------------------------------------------------------
// CSS class names for density
// ---------------------------------------------------------------------------

export const DENSITY_CLASSES: Record<DataTableDensity, { cell: string; row: string }> = {
  compact: { cell: 'px-4 py-2 text-[13px]', row: 'h-9' },
  normal: { cell: 'px-4 py-2.5 text-[13px]', row: 'h-10' },
  spacious: { cell: 'px-4 py-3 text-sm', row: 'h-12' },
};

// ---------------------------------------------------------------------------
// Column IDs for auto-generated columns
// ---------------------------------------------------------------------------

export const SELECTION_COLUMN_ID = '__selection';
export const ACTIONS_COLUMN_ID = '__actions';

// ---------------------------------------------------------------------------
// Animation delays
// ---------------------------------------------------------------------------

export const ROW_ANIMATION_DELAY_MS = 30;
export const SKELETON_ANIMATION_DELAY_MS = 50;
