'use client';

import { useState, useCallback, useMemo } from 'react';

// ---------------------------------------------------------------------------
// (23) Optimistic update model hook
// ---------------------------------------------------------------------------

export interface UseDraftCommitOptions {
  onCommit?: (drafts: Map<string, Map<string, unknown>>) => Promise<void>;
}

export interface UseDraftCommitReturn {
  drafts: Map<string, Map<string, unknown>>;
  isDirty: boolean;
  setDraft: (rowId: string, columnId: string, value: unknown) => void;
  getDraft: (rowId: string, columnId: string) => unknown | undefined;
  hasDraft: (rowId: string, columnId: string) => boolean;
  clearDraft: (rowId: string, columnId: string) => void;
  clearAllDrafts: () => void;
  commitAll: () => Promise<void>;
  isCommitting: boolean;
}

export function useDraftCommit(options: UseDraftCommitOptions = {}): UseDraftCommitReturn {
  const [drafts, setDrafts] = useState<Map<string, Map<string, unknown>>>(new Map());
  const [isCommitting, setIsCommitting] = useState(false);

  const isDirty = useMemo(() => drafts.size > 0, [drafts]);

  const setDraft = useCallback((rowId: string, columnId: string, value: unknown) => {
    setDrafts((prev) => {
      const next = new Map(prev);
      const row = new Map(next.get(rowId) ?? []);
      row.set(columnId, value);
      next.set(rowId, row);
      return next;
    });
  }, []);

  const getDraft = useCallback(
    (rowId: string, columnId: string) => drafts.get(rowId)?.get(columnId),
    [drafts]
  );

  const hasDraft = useCallback(
    (rowId: string, columnId: string) => drafts.get(rowId)?.has(columnId) ?? false,
    [drafts]
  );

  const clearDraft = useCallback((rowId: string, columnId: string) => {
    setDrafts((prev) => {
      const next = new Map(prev);
      const row = next.get(rowId);
      if (row) {
        row.delete(columnId);
        if (row.size === 0) next.delete(rowId);
      }
      return next;
    });
  }, []);

  const clearAllDrafts = useCallback(() => setDrafts(new Map()), []);

  const commitAll = useCallback(async () => {
    if (drafts.size === 0) return;
    setIsCommitting(true);
    try {
      await options.onCommit?.(drafts);
      setDrafts(new Map());
    } finally {
      setIsCommitting(false);
    }
  }, [drafts, options.onCommit]);

  return {
    drafts,
    isDirty,
    setDraft,
    getDraft,
    hasDraft,
    clearDraft,
    clearAllDrafts,
    commitAll,
    isCommitting,
  };
}
