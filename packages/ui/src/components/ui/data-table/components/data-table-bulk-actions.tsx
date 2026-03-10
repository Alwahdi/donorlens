'use client';

import { useState } from 'react';
import { ChevronDown, X } from 'lucide-react';
import type { BulkActionDef, RowWithId } from '../types';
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
} from '../../alert-dialog';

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
  const [confirmAction, setConfirmAction] = useState<BulkActionDef<TData> | null>(null);

  if (selectedCount === 0) return null;

  const availableActions = bulkActions.filter(
    (action) => !action.minSelection || selectedCount >= action.minSelection
  );

  const normalActions = availableActions.filter((a) => a.variant !== 'destructive');
  const destructiveActions = availableActions.filter((a) => a.variant === 'destructive');

  const handleAction = (action: BulkActionDef<TData>) => {
    if (action.confirm) {
      setConfirmAction(action);
    } else {
      action.onAction(selectedRows);
    }
  };

  const confirmDescription = confirmAction?.confirm
    ? typeof confirmAction.confirm.description === 'function'
      ? confirmAction.confirm.description(selectedRows)
      : confirmAction.confirm.description
    : '';

  return (
    <>
      <div className="flex items-center gap-2 py-2 mb-3 rounded-lg border border-primary/20 bg-primary/[0.03] px-4">
        <span className="inline-flex items-center rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary ring-1 ring-inset ring-primary/20">
          {selectedCount} selected
        </span>

        {availableActions.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90 transition-colors">
                Actions
                <ChevronDown className="h-3 w-3" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {normalActions.map((action) => {
                const Icon = action.icon;
                return (
                  <DropdownMenuItem key={action.id} onClick={() => handleAction(action)}>
                    {Icon && <Icon className="mr-2 h-4 w-4" />}
                    <span className="flex-1">{action.label}</span>
                    <span className="ml-4 text-[10px] text-muted-foreground">
                      {selectedCount} {selectedCount === 1 ? 'item' : 'items'}
                    </span>
                  </DropdownMenuItem>
                );
              })}
              {destructiveActions.length > 0 && normalActions.length > 0 && (
                <DropdownMenuSeparator />
              )}
              {destructiveActions.map((action) => {
                const Icon = action.icon;
                return (
                  <DropdownMenuItem
                    key={action.id}
                    onClick={() => handleAction(action)}
                    className="text-destructive focus:text-destructive"
                  >
                    {Icon && <Icon className="mr-2 h-4 w-4" />}
                    <span className="flex-1">{action.label}</span>
                    <span className="ml-4 text-[10px] text-muted-foreground">
                      {selectedCount} {selectedCount === 1 ? 'item' : 'items'}
                    </span>
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        )}

        <button
          onClick={onClearSelection}
          className="ml-auto inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          title="Clear selection"
        >
          <X className="h-3 w-3" />
          Clear
        </button>
      </div>

      <AlertDialog open={!!confirmAction} onOpenChange={(open) => !open && setConfirmAction(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmAction?.confirm?.title ?? 'Confirm action'}</AlertDialogTitle>
            <AlertDialogDescription>{confirmDescription}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                confirmAction?.onAction(selectedRows);
                setConfirmAction(null);
              }}
              className={
                confirmAction?.variant === 'destructive'
                  ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90'
                  : undefined
              }
            >
              {confirmAction?.label ?? 'Confirm'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
