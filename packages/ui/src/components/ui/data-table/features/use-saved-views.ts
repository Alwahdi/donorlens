'use client';

import { useState, useCallback } from 'react';
import type { SavedView, DataTableViewState } from '../types';
import { createSavedView } from '../utils/view-serializer';

// ---------------------------------------------------------------------------
// (14) Persistent/saved/shareable views hook
// ---------------------------------------------------------------------------

export interface UseSavedViewsOptions {
  views?: SavedView[];
  onSaveView?: (view: SavedView) => void;
  onDeleteView?: (viewId: string) => void;
}

export interface UseSavedViewsReturn {
  savedViews: SavedView[];
  activeViewId: string | null;
  saveView: (name: string, state: DataTableViewState, description?: string) => SavedView;
  deleteView: (viewId: string) => void;
  setActiveView: (viewId: string | null) => void;
  getView: (viewId: string) => SavedView | undefined;
}

export function useSavedViews(options: UseSavedViewsOptions = {}): UseSavedViewsReturn {
  const [savedViews, setSavedViews] = useState<SavedView[]>(options.views ?? []);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);

  const saveView = useCallback(
    (name: string, state: DataTableViewState, description?: string) => {
      const view = createSavedView(name, state, description);
      setSavedViews((prev) => [...prev, view]);
      options.onSaveView?.(view);
      return view;
    },
    [options.onSaveView]
  );

  const deleteView = useCallback(
    (viewId: string) => {
      setSavedViews((prev) => prev.filter((v) => v.id !== viewId));
      if (activeViewId === viewId) setActiveViewId(null);
      options.onDeleteView?.(viewId);
    },
    [activeViewId, options.onDeleteView]
  );

  const setActiveView = useCallback((viewId: string | null) => {
    setActiveViewId(viewId);
  }, []);

  const getView = useCallback(
    (viewId: string) => savedViews.find((v) => v.id === viewId),
    [savedViews]
  );

  return {
    savedViews,
    activeViewId,
    saveView,
    deleteView,
    setActiveView,
    getView,
  };
}
