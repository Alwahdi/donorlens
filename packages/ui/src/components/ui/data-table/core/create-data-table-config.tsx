'use client';

import type { ColumnDef } from '@tanstack/react-table';
import { MoreVertical } from 'lucide-react';
import type {
  DataTableProps,
  RowWithId,
  ActionDef,
  ColumnSemanticType,
  TypedColumnMeta,
} from '../types';
import { inferColumnType } from '../utils/column-type-utils';
import { SELECTION_COLUMN_ID, ACTIONS_COLUMN_ID } from './constants';
import { Checkbox } from '../../checkbox';
import { Button } from '../../button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../dropdown-menu';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../../alert-dialog';

// ---------------------------------------------------------------------------
// Semantic type → TanStack filterFn key mapping
// ---------------------------------------------------------------------------

const TYPE_TO_FILTER_FN: Record<ColumnSemanticType, string | null> = {
  text: 'text',
  email: 'text',
  number: 'numberRange',
  currency: 'numberRange',
  progress: 'numberRange',
  date: 'dateRange',
  datetime: 'dateRange',
  enum: 'select',
  badge: 'select',
  boolean: 'boolean',
  avatar: null,
  selection: null,
  actions: null,
};

// Types that should not have filtering enabled
const NON_FILTERABLE_TYPES: Set<ColumnSemanticType> = new Set(['avatar', 'selection', 'actions']);

// ---------------------------------------------------------------------------
// Enrich a single user-defined column with inferred type, filterFn, etc.
// ---------------------------------------------------------------------------

function enrichColumn<TData extends RowWithId>(
  colDef: ColumnDef<TData, unknown>,
  data: TData[]
): ColumnDef<TData, unknown> {
  const meta = (colDef.meta ?? {}) as TypedColumnMeta;

  // 1. Resolve accessor key
  const accessorKey =
    typeof (colDef as { accessorKey?: string }).accessorKey === 'string'
      ? (colDef as { accessorKey: string }).accessorKey
      : colDef.id;

  // 2. Resolve semantic type: explicit meta.type wins, otherwise infer
  const resolvedType: ColumnSemanticType =
    meta.type ?? (accessorKey ? inferColumnType(accessorKey) : 'text');

  // 3. Resolve filterFn from type
  const filterFnKey = TYPE_TO_FILTER_FN[resolvedType];

  // 4. Determine enableColumnFilter
  const shouldDisableFilter = NON_FILTERABLE_TYPES.has(resolvedType);

  // 5. Auto-generate filterOptions for enum/badge columns
  let filterOptions = meta.filterOptions;
  if (
    !filterOptions &&
    (resolvedType === 'enum' || resolvedType === 'badge') &&
    accessorKey &&
    data.length > 0
  ) {
    const uniqueValues = new Set<string>();
    for (const row of data) {
      const val = (row as Record<string, unknown>)[accessorKey];
      if (val !== null && val !== undefined && val !== '') {
        uniqueValues.add(String(val));
      }
    }
    filterOptions = Array.from(uniqueValues)
      .sort((a, b) => a.localeCompare(b))
      .map((v) => ({
        label: v.charAt(0).toUpperCase() + v.slice(1),
        value: v,
      }));
  }

  // 6. Merge — never override explicit user settings
  return {
    ...colDef,
    filterFn:
      colDef.filterFn ?? (filterFnKey as ColumnDef<TData, unknown>['filterFn']) ?? undefined,
    enableColumnFilter: colDef.enableColumnFilter ?? (shouldDisableFilter ? false : undefined),
    meta: {
      ...meta,
      type: resolvedType,
      ...(filterOptions ? { filterOptions } : {}),
    },
  };
}

// ---------------------------------------------------------------------------
// Build the final columns array, injecting selection and actions columns
// ---------------------------------------------------------------------------

export function buildColumns<TData extends RowWithId>(
  props: DataTableProps<TData>
): ColumnDef<TData, unknown>[] {
  const columns: ColumnDef<TData, unknown>[] = [];

  // Auto-prepend selection checkbox column
  if (props.enableRowSelection) {
    columns.push({
      id: SELECTION_COLUMN_ID,
      header: ({ table }) => {
        if (props.selectionMode === 'single') return null;
        const isAllSelected = table.getIsAllPageRowsSelected();
        const isSomeSelected = table.getIsSomePageRowsSelected();
        return (
          <Checkbox
            // @ts-ignore
            checked={isAllSelected || (isSomeSelected && 'indeterminate')}
            onCheckedChange={(value) => table.toggleAllPageRowsSelected(!!value)}
            aria-label="Select all"
          />
        );
      },
      cell: ({ row }) => (
        <Checkbox
          checked={row.getIsSelected()}
          disabled={!row.getCanSelect()}
          onCheckedChange={(value) => row.toggleSelected(!!value)}
          aria-label="Select row"
          onClick={(e) => e.stopPropagation()}
        />
      ),
      enableSorting: false,
      enableColumnFilter: false,
      size: 40,
      meta: {
        type: 'selection' as const,
        filterable: false,
        searchable: false,
      },
    });
  }

  // Add user-defined columns — enriched with type inference and filter config
  const enrichedUserColumns = (props.columns as ColumnDef<TData, unknown>[]).map((col) =>
    enrichColumn(col, props.data)
  );
  columns.push(...enrichedUserColumns);

  // Auto-append actions column
  if (props.actions && props.actions.length > 0) {
    const actions = props.actions as ActionDef<TData>[];
    columns.push({
      id: ACTIONS_COLUMN_ID,
      header: '',
      cell: ({ row }) => {
        const data = row.original;
        const availableActions = actions.filter(
          (action) => !action.isAvailable || action.isAvailable(data)
        );
        if (availableActions.length === 0) return null;

        const normalActions = availableActions.filter((a) => a.variant !== 'destructive');
        const destructiveActions = availableActions.filter((a) => a.variant === 'destructive');

        return (
          <div className="flex justify-end" onClick={(e) => e.stopPropagation()}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon-sm">
                  <MoreVertical className="h-4 w-4" />
                  <span className="sr-only">Actions</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {normalActions.map((action) => (
                  <DropdownMenuItem
                    key={action.id}
                    disabled={action.isDisabled?.(data)}
                    onClick={() => action.onAction(data)}
                  >
                    {action.icon && <action.icon className="mr-2 h-4 w-4" />}
                    {action.label}
                  </DropdownMenuItem>
                ))}
                {destructiveActions.length > 0 && normalActions.length > 0 && (
                  <DropdownMenuSeparator />
                )}
                {destructiveActions.map((action) => {
                  const disabled = action.isDisabled?.(data);
                  if (action.confirm && !disabled) {
                    const desc =
                      typeof action.confirm.description === 'function'
                        ? action.confirm.description(data)
                        : action.confirm.description;
                    return (
                      <AlertDialog key={action.id}>
                        <AlertDialogTrigger asChild>
                          <DropdownMenuItem
                            className="text-destructive focus:text-destructive"
                            onSelect={(e) => e.preventDefault()}
                          >
                            {action.icon && <action.icon className="mr-2 h-4 w-4" />}
                            {action.label}
                          </DropdownMenuItem>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>{action.confirm.title}</AlertDialogTitle>
                            <AlertDialogDescription>{desc}</AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Cancel</AlertDialogCancel>
                            <AlertDialogAction
                              onClick={() => action.onAction(data)}
                              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                            >
                              {action.label}
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    );
                  }
                  return (
                    <DropdownMenuItem
                      key={action.id}
                      disabled={disabled}
                      onClick={() => action.onAction(data)}
                      className="text-destructive focus:text-destructive"
                    >
                      {action.icon && <action.icon className="mr-2 h-4 w-4" />}
                      {action.label}
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        );
      },
      enableSorting: false,
      enableColumnFilter: false,
      size: 60,
      meta: {
        type: 'actions' as const,
        filterable: false,
        searchable: false,
      },
    });
  }

  return columns;
}

// ---------------------------------------------------------------------------
// Resolve row ID from data
// ---------------------------------------------------------------------------

export function getRowId<TData extends RowWithId>(row: TData): string {
  return String(row.id);
}
