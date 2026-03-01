import type { ColumnSemanticType } from '../types';
import type { LegacyFilterType } from '../types/filters';

// ---------------------------------------------------------------------------
// (19) Semantic type → default behaviors registry
// ---------------------------------------------------------------------------

export interface ColumnTypeRegistryEntry {
  filterType: LegacyFilterType;
  searchable: boolean;
  filterable: boolean;
  sortable: boolean;
  formatValue?: (value: unknown) => string;
}

const registry = new Map<ColumnSemanticType, ColumnTypeRegistryEntry>();

// Default entries
registry.set('text', { filterType: 'text', searchable: true, filterable: true, sortable: true });
registry.set('number', {
  filterType: 'number',
  searchable: false,
  filterable: true,
  sortable: true,
});
registry.set('currency', {
  filterType: 'number',
  searchable: false,
  filterable: true,
  sortable: true,
  formatValue: (v) =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(v)),
});
registry.set('date', { filterType: 'date', searchable: false, filterable: true, sortable: true });
registry.set('datetime', {
  filterType: 'date',
  searchable: false,
  filterable: true,
  sortable: true,
});
registry.set('boolean', {
  filterType: 'select',
  searchable: false,
  filterable: true,
  sortable: true,
});
registry.set('enum', { filterType: 'select', searchable: true, filterable: true, sortable: true });
registry.set('email', { filterType: 'text', searchable: true, filterable: true, sortable: true });
registry.set('avatar', {
  filterType: 'text',
  searchable: false,
  filterable: false,
  sortable: false,
});
registry.set('badge', { filterType: 'select', searchable: true, filterable: true, sortable: true });
registry.set('progress', {
  filterType: 'number',
  searchable: false,
  filterable: true,
  sortable: true,
});
registry.set('actions', {
  filterType: 'text',
  searchable: false,
  filterable: false,
  sortable: false,
});
registry.set('selection', {
  filterType: 'text',
  searchable: false,
  filterable: false,
  sortable: false,
});

// ---------------------------------------------------------------------------
// Lookup
// ---------------------------------------------------------------------------

export function getColumnTypeEntry(type: ColumnSemanticType): ColumnTypeRegistryEntry {
  return registry.get(type) ?? registry.get('text')!;
}

// ---------------------------------------------------------------------------
// Register custom types
// ---------------------------------------------------------------------------

export function registerColumnType(type: ColumnSemanticType, entry: ColumnTypeRegistryEntry): void {
  registry.set(type, entry);
}

export { registry as columnTypeRegistry };
