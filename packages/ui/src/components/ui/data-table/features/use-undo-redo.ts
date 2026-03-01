'use client';

import { useState, useCallback } from 'react';

// ---------------------------------------------------------------------------
// (12) Undo/redo stack hook
// ---------------------------------------------------------------------------

export interface UndoRedoEntry<T = unknown> {
  type: string;
  label: string;
  data: T;
  timestamp: number;
}

export interface UseUndoRedoOptions {
  maxHistory?: number;
}

export interface UseUndoRedoReturn {
  canUndo: boolean;
  canRedo: boolean;
  undo: () => UndoRedoEntry | undefined;
  redo: () => UndoRedoEntry | undefined;
  push: (entry: Omit<UndoRedoEntry, 'timestamp'>) => void;
  clear: () => void;
  undoStack: UndoRedoEntry[];
  redoStack: UndoRedoEntry[];
}

export function useUndoRedo(options: UseUndoRedoOptions = {}): UseUndoRedoReturn {
  const { maxHistory = 50 } = options;
  const [undoStack, setUndoStack] = useState<UndoRedoEntry[]>([]);
  const [redoStack, setRedoStack] = useState<UndoRedoEntry[]>([]);

  const push = useCallback(
    (entry: Omit<UndoRedoEntry, 'timestamp'>) => {
      setUndoStack((prev) => {
        const next = [...prev, { ...entry, timestamp: Date.now() }];
        return next.slice(-maxHistory);
      });
      setRedoStack([]); // Clear redo on new action
    },
    [maxHistory]
  );

  const undo = useCallback(() => {
    let entry: UndoRedoEntry | undefined;
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      entry = prev[prev.length - 1];
      return prev.slice(0, -1);
    });
    if (entry) {
      setRedoStack((prev) => [...prev, entry!]);
    }
    return entry;
  }, []);

  const redo = useCallback(() => {
    let entry: UndoRedoEntry | undefined;
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      entry = prev[prev.length - 1];
      return prev.slice(0, -1);
    });
    if (entry) {
      setUndoStack((prev) => [...prev, entry!]);
    }
    return entry;
  }, []);

  const clear = useCallback(() => {
    setUndoStack([]);
    setRedoStack([]);
  }, []);

  return {
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undo,
    redo,
    push,
    clear,
    undoStack,
    redoStack,
  };
}
