'use client';

import { useEffect, useRef } from 'react';
import type { ActionDef, RowWithId } from '../types';
import { cn } from '../../../../lib/utils';

// ---------------------------------------------------------------------------
// Right-click context menu component
// ---------------------------------------------------------------------------

interface DataTableContextMenuProps<TData extends RowWithId> {
  isOpen: boolean;
  position: { x: number; y: number };
  row: TData | null;
  actions: ActionDef<TData>[];
  onClose: () => void;
}

export function DataTableContextMenu<TData extends RowWithId>({
  isOpen,
  position,
  row,
  actions,
  onClose,
}: DataTableContextMenuProps<TData>) {
  const menuRef = useRef<HTMLDivElement>(null);

  // Close on click outside
  useEffect(() => {
    if (!isOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('mousedown', handleClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !row) return null;

  const availableActions = actions.filter(
    (action) => !action.isAvailable || action.isAvailable(row)
  );

  if (availableActions.length === 0) return null;

  return (
    <div
      ref={menuRef}
      className="fixed z-50 min-w-[160px] rounded-md border bg-popover p-1 shadow-md animate-in fade-in-0 zoom-in-95"
      style={{ left: position.x, top: position.y }}
    >
      {availableActions.map((action) => {
        const Icon = action.icon;
        const disabled = action.isDisabled?.(row);
        return (
          <button
            key={action.id}
            disabled={disabled}
            onClick={() => {
              action.onAction(row);
              onClose();
            }}
            className={cn(
              'w-full flex items-center gap-2 px-2 py-1.5 text-xs rounded-sm transition-colors text-left',
              disabled
                ? 'opacity-50 cursor-not-allowed'
                : action.variant === 'destructive'
                  ? 'text-destructive hover:bg-destructive/10'
                  : 'hover:bg-muted'
            )}
          >
            {Icon && <Icon className="h-3.5 w-3.5" />}
            <span className="flex-1">{action.label}</span>
            {action.shortcut && (
              <span className="text-[10px] text-muted-foreground">{action.shortcut}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
