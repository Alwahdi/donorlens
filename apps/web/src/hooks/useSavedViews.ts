'use client';

import { useState, useCallback, useMemo } from 'react';
import {
  useSavedViewsQuery,
  useSavedViewMutations,
  type SavedView as ApiSavedView,
  type SavedViewState,
} from '@dl/api';

interface ViewState {
  sorting: { id: string; desc: boolean }[];
  columnFilters: { id: string; value: unknown }[];
  globalFilter: string;
  columnVisibility: Record<string, boolean>;
  columnOrder: string[];
  pagination: { pageIndex: number; pageSize: number };
}

type UiSavedView = {
  id: string;
  name: string;
  description?: string;
  state: ViewState;
  isPreset?: boolean;
  createdAt?: string;
  updatedAt?: string;
};

function apiToUiView(v: ApiSavedView): UiSavedView {
  return {
    id: v.id,
    name: v.name,
    description: v.description ?? undefined,
    state: v.state as unknown as ViewState,
    isPreset: v.isShared,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
  };
}

export function useSavedViews(module: string, getCurrentState: () => ViewState) {
  const { data: views = [] } = useSavedViewsQuery(module);
  const { create, update, remove } = useSavedViewMutations(module);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);

  const uiViews = useMemo(() => views.map(apiToUiView), [views]);

  const onSelectView = useCallback((viewId: string | null) => {
    setActiveViewId(viewId);
  }, []);

  const onSaveView = useCallback(
    (name: string, description?: string) => {
      const state = getCurrentState();
      create.mutate({
        module,
        name,
        description: description ?? null,
        state: state as unknown as SavedViewState,
      });
    },
    [create, module, getCurrentState]
  );

  const onDeleteView = useCallback(
    (viewId: string) => {
      const shouldClearActive = activeViewId === viewId;
      remove.mutate(viewId, {
        onSuccess: () => {
          if (shouldClearActive) setActiveViewId(null);
        },
      });
    },
    [remove, activeViewId]
  );

  const onRenameView = useCallback(
    (viewId: string, name: string) => {
      update.mutate({ viewId, input: { name } });
    },
    [update]
  );

  const activeView = useMemo(
    () => (activeViewId ? views.find((v: ApiSavedView) => v.id === activeViewId) : null),
    [activeViewId, views]
  );

  return {
    views: uiViews,
    activeViewId,
    activeView,
    onSelectView,
    onSaveView,
    onDeleteView,
    onRenameView,
  };
}
