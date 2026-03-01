// ---------------------------------------------------------------------------
// Multi-sort configuration
// ---------------------------------------------------------------------------

export interface SortColumn {
  id: string;
  desc: boolean;
}

export interface MultiSortConfig {
  /** Whether multi-column sort is enabled */
  enabled: boolean;
  /** Maximum number of columns that can be sorted simultaneously */
  maxColumns: number;
  /** Current sort state */
  sorting: SortColumn[];
}
