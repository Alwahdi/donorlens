// ---------------------------------------------------------------------------
// Filter operators
// ---------------------------------------------------------------------------

export type TextFilterOperator =
  | 'contains'
  | 'equals'
  | 'startsWith'
  | 'endsWith'
  | 'isEmpty'
  | 'isNotEmpty';
export type NumberFilterOperator = 'eq' | 'neq' | 'gt' | 'gte' | 'lt' | 'lte' | 'between';
export type DateFilterOperator = 'is' | 'before' | 'after' | 'between' | 'isEmpty' | 'isNotEmpty';
export type SelectFilterOperator = 'is' | 'isNot' | 'isAnyOf';
export type BooleanFilterOperator = 'is';

export type FilterOperator =
  | TextFilterOperator
  | NumberFilterOperator
  | DateFilterOperator
  | SelectFilterOperator
  | BooleanFilterOperator;

// ---------------------------------------------------------------------------
// Filter values (typed per-column kind)
// ---------------------------------------------------------------------------

export interface TextFilterValue {
  type: 'text';
  operator: TextFilterOperator;
  value: string;
}

export interface NumberFilterValue {
  type: 'number';
  operator: NumberFilterOperator;
  value: number;
  valueTo?: number; // for 'between'
}

export interface DateFilterValue {
  type: 'date';
  operator: DateFilterOperator;
  value: string; // ISO date
  valueTo?: string; // for 'between'
}

export interface SelectFilterValue {
  type: 'select';
  operator: SelectFilterOperator;
  value: string | string[];
}

export interface BooleanFilterValue {
  type: 'boolean';
  operator: BooleanFilterOperator;
  value: boolean;
}

export type FilterValue =
  | TextFilterValue
  | NumberFilterValue
  | DateFilterValue
  | SelectFilterValue
  | BooleanFilterValue;

// ---------------------------------------------------------------------------
// Filter condition (a single filter on a column)
// ---------------------------------------------------------------------------

export interface FilterCondition {
  id: string;
  columnId: string;
  value: FilterValue;
}

// ---------------------------------------------------------------------------
// Filter group (AND / OR composition)
// ---------------------------------------------------------------------------

export interface FilterGroup {
  operator: 'and' | 'or';
  conditions: (FilterCondition | FilterGroup)[];
}

// ---------------------------------------------------------------------------
// Legacy filter meta (backward-compatible with current data-table)
// ---------------------------------------------------------------------------

export type LegacyFilterType = 'text' | 'select' | 'date' | 'number';

export interface LegacyColumnFilterMeta {
  filterType?: LegacyFilterType;
  filterOptions?: { label: string; value: string }[];
}
