'use client';

import { useState, useCallback } from 'react';
import type { EditableCell } from '../types';

// ---------------------------------------------------------------------------
// (22) Cell/row level inline editing hook
// ---------------------------------------------------------------------------

export interface UseInlineEditingOptions {
  enabled?: boolean;
  onCellEdit?: (rowId: string, columnId: string, value: unknown) => void | Promise<void>;
}

export interface UseInlineEditingReturn {
  editingCell: EditableCell | null;
  startEditing: (rowId: string, columnId: string, currentValue: unknown) => void;
  cancelEditing: () => void;
  commitEdit: (value: unknown) => Promise<void>;
  isEditing: (rowId: string, columnId: string) => boolean;
}

export function useInlineEditing(options: UseInlineEditingOptions = {}): UseInlineEditingReturn {
  const { enabled = false, onCellEdit } = options;
  const [editingCell, setEditingCell] = useState<EditableCell | null>(null);

  const startEditing = useCallback(
    (rowId: string, columnId: string, currentValue: unknown) => {
      if (!enabled) return;
      setEditingCell({
        rowId,
        columnId,
        value: currentValue,
        originalValue: currentValue,
        isEditing: true,
        isDirty: false,
      });
    },
    [enabled]
  );

  const cancelEditing = useCallback(() => {
    setEditingCell(null);
  }, []);

  const commitEdit = useCallback(
    async (value: unknown) => {
      if (!editingCell) return;
      try {
        await onCellEdit?.(editingCell.rowId, editingCell.columnId, value);
        setEditingCell(null);
      } catch (error) {
        setEditingCell((prev) =>
          prev ? { ...prev, error: error instanceof Error ? error.message : 'Edit failed' } : null
        );
      }
    },
    [editingCell, onCellEdit]
  );

  const isEditing = useCallback(
    (rowId: string, columnId: string) =>
      editingCell?.rowId === rowId && editingCell?.columnId === columnId,
    [editingCell]
  );

  return { editingCell, startEditing, cancelEditing, commitEdit, isEditing };
}
