import type { ColumnSemanticType, TypedColumnMeta } from '../types';
import type { LegacyFilterType } from '../types/filters';

// ---------------------------------------------------------------------------
// Default behaviors per column semantic type
// ---------------------------------------------------------------------------

interface ColumnTypeDefaults {
  filterable: boolean;
  searchable: boolean;
  sortable: boolean;
  filterType: LegacyFilterType;
}

const COLUMN_TYPE_DEFAULTS: Record<ColumnSemanticType, ColumnTypeDefaults> = {
  text: { filterable: true, searchable: true, sortable: true, filterType: 'text' },
  number: { filterable: true, searchable: false, sortable: true, filterType: 'number' },
  currency: { filterable: true, searchable: false, sortable: true, filterType: 'number' },
  date: { filterable: true, searchable: false, sortable: true, filterType: 'date' },
  datetime: { filterable: true, searchable: false, sortable: true, filterType: 'date' },
  boolean: { filterable: true, searchable: false, sortable: true, filterType: 'select' },
  enum: { filterable: true, searchable: true, sortable: true, filterType: 'select' },
  email: { filterable: true, searchable: true, sortable: true, filterType: 'text' },
  avatar: { filterable: false, searchable: false, sortable: false, filterType: 'text' },
  badge: { filterable: true, searchable: true, sortable: true, filterType: 'select' },
  progress: { filterable: true, searchable: false, sortable: true, filterType: 'number' },
  actions: { filterable: false, searchable: false, sortable: false, filterType: 'text' },
  selection: { filterable: false, searchable: false, sortable: false, filterType: 'text' },
};

// ---------------------------------------------------------------------------
// Get defaults for a column type
// ---------------------------------------------------------------------------

export function getColumnTypeDefaults(type: ColumnSemanticType): ColumnTypeDefaults {
  return COLUMN_TYPE_DEFAULTS[type] ?? COLUMN_TYPE_DEFAULTS.text;
}

// ---------------------------------------------------------------------------
// Resolve effective column meta (merge type defaults with explicit overrides)
// ---------------------------------------------------------------------------

export function resolveColumnMeta(meta?: TypedColumnMeta): {
  filterable: boolean;
  searchable: boolean;
  sortable: boolean;
  filterType: LegacyFilterType;
} {
  const type = meta?.type ?? 'text';
  const defaults = getColumnTypeDefaults(type);

  return {
    filterable: meta?.filterable ?? defaults.filterable,
    searchable: meta?.searchable ?? defaults.searchable,
    sortable: defaults.sortable,
    filterType: defaults.filterType,
  };
}

// ---------------------------------------------------------------------------
// Infer semantic type from column accessorKey name
// ---------------------------------------------------------------------------

export function inferColumnType(accessorKey: string): ColumnSemanticType {
  const key = accessorKey.toLowerCase();

  if (key.includes('email')) return 'email';
  if (
    key.includes('date') ||
    key.includes('created') ||
    key.includes('updated') ||
    key.endsWith('_at') ||
    key.endsWith('At')
  )
    return 'date';
  if (
    key.includes('amount') ||
    key.includes('price') ||
    key.includes('cost') ||
    key.includes('total') ||
    key.includes('revenue')
  )
    return 'currency';
  if (
    key.includes('count') ||
    key.includes('quantity') ||
    key.includes('number') ||
    key.includes('age')
  )
    return 'number';
  if (
    key.includes('status') ||
    key.includes('type') ||
    key.includes('role') ||
    key.includes('category')
  )
    return 'enum';
  if (
    key.includes('active') ||
    key.includes('enabled') ||
    key.includes('visible') ||
    key.startsWith('is') ||
    key.startsWith('has')
  )
    return 'boolean';
  if (key.includes('avatar') || key.includes('photo') || key.includes('image')) return 'avatar';
  if (key.includes('progress') || key.includes('completion') || key.includes('percent'))
    return 'progress';

  return 'text';
}

// ---------------------------------------------------------------------------
// Default value formatters per type
// ---------------------------------------------------------------------------

export function formatColumnValue(
  value: unknown,
  type: ColumnSemanticType,
  meta?: TypedColumnMeta
): string {
  if (value === null || value === undefined) return '';

  if (meta?.formatValue) return meta.formatValue(value);

  switch (type) {
    case 'currency': {
      const code = meta?.currencyCode ?? 'USD';
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: code }).format(
        Number(value)
      );
    }
    case 'number':
      return new Intl.NumberFormat('en-US').format(Number(value));
    case 'date':
      return new Date(String(value)).toLocaleDateString();
    case 'datetime':
      return new Date(String(value)).toLocaleString();
    case 'boolean':
      return value ? 'Yes' : 'No';
    case 'progress':
      return `${Math.round(Number(value) * 100)}%`;
    default:
      return String(value);
  }
}
