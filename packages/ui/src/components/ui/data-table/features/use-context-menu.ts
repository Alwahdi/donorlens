'use client';

import { useState, useCallback } from 'react';
import type { RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (11) Right-click context menu hook
// ---------------------------------------------------------------------------

export interface ContextMenuState<TData> {
  isOpen: boolean;
  position: { x: number; y: number };
  row: TData | null;
}

export interface UseContextMenuOptions {
  enabled?: boolean;
}

export interface UseContextMenuReturn<TData extends RowWithId> {
  contextMenu: ContextMenuState<TData>;
  openContextMenu: (event: React.MouseEvent, row: TData) => void;
  closeContextMenu: () => void;
}

export function useContextMenu<TData extends RowWithId>(
  options: UseContextMenuOptions = {}
): UseContextMenuReturn<TData> {
  const { enabled = true } = options;

  const [contextMenu, setContextMenu] = useState<ContextMenuState<TData>>({
    isOpen: false,
    position: { x: 0, y: 0 },
    row: null,
  });

  const openContextMenu = useCallback(
    (event: React.MouseEvent, row: TData) => {
      if (!enabled) return;
      event.preventDefault();
      setContextMenu({
        isOpen: true,
        position: { x: event.clientX, y: event.clientY },
        row,
      });
    },
    [enabled]
  );

  const closeContextMenu = useCallback(() => {
    setContextMenu((prev) => ({ ...prev, isOpen: false, row: null }));
  }, []);

  return { contextMenu, openContextMenu, closeContextMenu };
}
