'use client';

import { X } from 'lucide-react';
import type { BulkActionDef, RowWithId } from '../types';
import { cn } from '../../../../lib/utils';

// ---------------------------------------------------------------------------
// Bulk action bar (appears when rows are selected)
// ---------------------------------------------------------------------------

interface DataTableBulkActionsProps<TData extends RowWithId> {
  selectedRows: TData[];
  selectedCount: number;
  bulkActions: BulkActionDef<TData>[];
  onClearSelection: () => void;
}

export function DataTableBulkActions<TData extends RowWithId>({
  selectedRows,
  selectedCount,
  bulkActions,
  onClearSelection,
}: DataTableBulkActionsProps<TData>) {
  if (selectedCount === 0) return null;

  const availableActions = bulkActions.filter(
    (action) => !action.minSelection || selectedCount >= action.minSelection
  );

  return (
    <div className="flex items-center gap-2 px-3 py-2 border-b border-primary/20 bg-primary/5">
      <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">
        {selectedCount} selected
      </span>
      <div className="flex items-center gap-1.5 ml-1">
        {availableActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.id}
              onClick={() => action.onAction(selectedRows)}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset transition-colors cursor-pointer',
                action.variant === 'destructive'
                  ? 'bg-destructive/10 text-destructive ring-destructive/20 hover:bg-destructive/20'
                  : 'bg-primary/10 text-primary ring-primary/20 hover:bg-primary/20'
              )}
            >
              {Icon && <Icon className="h-3 w-3" />}
              {action.label}
            </button>
          );
        })}
      </div>
      <button
        onClick={onClearSelection}
        className="ml-auto inline-flex items-center rounded-full p-0.5 text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
        title="Clear selection"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
