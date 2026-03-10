'use client';

import { useCallback, useRef, useState } from 'react';
import type { Column, Table as TanStackTable } from '@tanstack/react-table';
import { SlidersHorizontal, GripVertical, Eye, EyeOff, Pin } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';
import { cn } from '../../../../lib/utils';
import { SELECTION_COLUMN_ID, ACTIONS_COLUMN_ID } from '../core/constants';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// Column manager with drag-to-reorder, visibility toggle, and pin controls
// ---------------------------------------------------------------------------

interface DataTableColumnToggleProps<TData extends RowWithId> {
  table: TanStackTable<TData>;
}

function getColumnLabel<TData>(col: Column<TData, unknown>): string {
  const header = col.columnDef.header;
  return typeof header === 'string' ? header : col.id;
}

type PinState = false | 'left' | 'right';
const PIN_CYCLE: PinState[] = [false, 'left', 'right'];

function nextPin(current: PinState): PinState {
  const idx = PIN_CYCLE.indexOf(current);
  return PIN_CYCLE[(idx + 1) % PIN_CYCLE.length]!;
}

export function DataTableColumnToggle<TData extends RowWithId>({
  table,
}: DataTableColumnToggleProps<TData>) {
  const manageable = table
    .getAllColumns()
    .filter((col) => col.id !== SELECTION_COLUMN_ID && col.id !== ACTIONS_COLUMN_ID);

  const orderedIds = table.getState().columnOrder;
  const sorted = orderedIds.length
    ? [...manageable].sort((a, b) => orderedIds.indexOf(a.id) - orderedIds.indexOf(b.id))
    : manageable;

  // Native DnD state
  const [dragIdx, setDragIdx] = useState<number | null>(null);
  const [overIdx, setOverIdx] = useState<number | null>(null);
  const dragCounter = useRef(0);

  const handleDragStart = useCallback((e: React.DragEvent, idx: number) => {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(idx));
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent, idx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setOverIdx(idx);
  }, []);

  const handleDragEnter = useCallback(() => {
    dragCounter.current++;
  }, []);

  const handleDragLeave = useCallback(() => {
    dragCounter.current--;
    if (dragCounter.current === 0) setOverIdx(null);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent, toIdx: number) => {
      e.preventDefault();
      const fromIdx = Number(e.dataTransfer.getData('text/plain'));
      if (fromIdx === toIdx) {
        setDragIdx(null);
        setOverIdx(null);
        dragCounter.current = 0;
        return;
      }
      const ids = sorted.map((c) => c.id);
      const [moved] = ids.splice(fromIdx, 1);
      ids.splice(toIdx, 0, moved!);
      table.setColumnOrder(ids);
      setDragIdx(null);
      setOverIdx(null);
      dragCounter.current = 0;
    },
    [sorted, table]
  );

  const handleDragEnd = useCallback(() => {
    setDragIdx(null);
    setOverIdx(null);
    dragCounter.current = 0;
  }, []);

  const handleReset = useCallback(() => {
    table.setColumnOrder([]);
    table.resetColumnVisibility();
    table.resetColumnPinning();
  }, [table]);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1.5 px-2 py-1 min-h-8 text-xs rounded-md border border-border/50 hover:bg-muted/30 transition-colors">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Columns
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-0" align="end">
        {/* Header */}
        <div className="flex items-center justify-between px-3 py-2 border-b border-border/40">
          <span className="text-xs font-medium">Manage Columns</span>
          <button
            onClick={handleReset}
            className="text-[11px] text-muted-foreground hover:text-foreground transition-colors"
          >
            Reset
          </button>
        </div>

        {/* Column list */}
        <div className="max-h-[400px] overflow-y-auto p-1">
          {sorted.map((col, idx) => {
            const pinned = col.getIsPinned();
            const visible = col.getIsVisible();
            const isDragging = dragIdx === idx;
            const isOver = overIdx === idx && dragIdx !== null && dragIdx !== idx;

            return (
              <div
                key={col.id}
                draggable
                onDragStart={(e) => handleDragStart(e, idx)}
                onDragOver={(e) => handleDragOver(e, idx)}
                onDragEnter={handleDragEnter}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDrop(e, idx)}
                onDragEnd={handleDragEnd}
                className={cn(
                  'flex items-center gap-2 py-1.5 px-2 rounded text-xs select-none',
                  'hover:bg-muted transition-colors',
                  isDragging && 'bg-muted shadow-sm opacity-50',
                  isOver && 'ring-1 ring-primary ring-offset-1'
                )}
              >
                {/* Drag handle */}
                <GripVertical className="h-3.5 w-3.5 text-muted-foreground cursor-grab shrink-0" />

                {/* Column name */}
                <span className={cn('flex-1 truncate', !visible && 'opacity-40')}>
                  {getColumnLabel(col)}
                </span>

                {/* Pin indicator */}
                {pinned && (
                  <span className="text-[10px] text-primary font-medium leading-none">
                    {pinned === 'left' ? 'L' : 'R'}
                  </span>
                )}

                {/* Pin toggle */}
                <button
                  onClick={() => col.pin(nextPin(pinned))}
                  className={cn(
                    'h-4 w-4 shrink-0 flex items-center justify-center rounded-sm transition-colors',
                    pinned ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                  )}
                  title={
                    pinned === 'left'
                      ? 'Pinned left — click to pin right'
                      : pinned === 'right'
                        ? 'Pinned right — click to unpin'
                        : 'Click to pin left'
                  }
                >
                  <Pin className="h-3 w-3" />
                </button>

                {/* Visibility toggle */}
                <button
                  onClick={() => col.toggleVisibility()}
                  className={cn(
                    'h-4 w-4 shrink-0 flex items-center justify-center transition-colors',
                    visible
                      ? 'text-muted-foreground hover:text-foreground'
                      : 'text-muted-foreground opacity-40'
                  )}
                  title={visible ? 'Hide column' : 'Show column'}
                >
                  {visible ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
                </button>
              </div>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
