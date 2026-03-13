'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { Pencil, Undo2, RotateCcw, Check, Plus } from 'lucide-react';
import { useDashboardLayoutQuery, useDashboardLayoutMutations } from '@dl/api';
import type { WidgetInstance } from '@dl/api';
import { DashboardBuilderProvider, useDashboardBuilder } from './contexts/DashboardBuilderContext';
import { DashboardFilterProvider } from './contexts/DashboardFilterContext';
import { DashboardGrid } from './DashboardGrid';
import { DashboardFilterBar } from './DashboardFilterBar';
import { WidgetCatalog } from './WidgetCatalog';
import { DashboardTemplates } from './DashboardTemplates';
import { useAutoSave, loadCachedLayout, clearCachedLayout } from './hooks/useAutoSave';
import { DEFAULT_WIDGETS } from './lib/widget-registry';

function DashboardToolbar() {
  const { editMode, toggleEditMode, canUndo, undo, resetToDefault, setEditMode } =
    useDashboardBuilder();
  const { reset } = useDashboardLayoutMutations();

  const handleReset = useCallback(() => {
    resetToDefault();
    clearCachedLayout();
    reset.mutate();
  }, [resetToDefault, reset]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <h1 className="text-lg font-semibold">Dashboard</h1>
          <DashboardFilterBar />
        </div>

        <div className="flex items-center gap-2">
          <DashboardTemplates />
          <Button
            variant={editMode ? 'default' : 'outline'}
            size="sm"
            onClick={() => {
              if (editMode) setEditMode(false);
              else toggleEditMode();
            }}
            className="gap-1.5"
          >
            {editMode ? (
              <>
                <Check className="h-4 w-4" />
                Done
              </>
            ) : (
              <>
                <Pencil className="h-4 w-4" />
                Customize
              </>
            )}
          </Button>
        </div>
      </div>

      {editMode && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
          <span className="text-xs font-medium text-primary mr-1">Editing</span>
          <div className="h-4 w-px bg-border" />
          <WidgetCatalog />
          <Button
            variant="ghost"
            size="sm"
            onClick={undo}
            disabled={!canUndo}
            className="gap-1.5 h-7 text-xs"
          >
            <Undo2 className="h-3.5 w-3.5" />
            Undo
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            className="gap-1.5 h-7 text-xs text-muted-foreground"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </Button>
          <div className="flex-1" />
          <span className="text-[11px] text-muted-foreground">
            Hover widgets to move, resize, or remove
          </span>
        </div>
      )}
    </div>
  );
}

function DashboardBuilderInner() {
  const { scheduleSave } = useAutoSave();

  const handleLayoutChange = useCallback(
    (widgets: WidgetInstance[], filters: Record<string, unknown>) => {
      scheduleSave(widgets, filters);
    },
    [scheduleSave]
  );

  const { data: serverLayout, isLoading } = useDashboardLayoutQuery();
  const [initialData, setInitialData] = useState<{
    widgets: WidgetInstance[];
    filters: Record<string, unknown>;
  } | null>(null);

  useEffect(() => {
    if (initialData || isLoading) return;

    // Load priority: API > localStorage > default
    if (serverLayout && !serverLayout.isDefault) {
      setInitialData({ widgets: serverLayout.widgets, filters: serverLayout.globalFilters });
      return;
    }

    const cached = loadCachedLayout();
    if (cached) {
      setInitialData({ widgets: cached.widgets, filters: cached.globalFilters });
      return;
    }

    setInitialData({ widgets: DEFAULT_WIDGETS, filters: {} });
  }, [isLoading, serverLayout]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!initialData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-7 w-32 rounded agent-shimmer" />
          <div className="h-8 w-24 rounded agent-shimmer" />
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-lg agent-shimmer" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <DashboardBuilderProvider
      initialWidgets={initialData.widgets}
      initialFilters={initialData.filters}
      onLayoutChange={handleLayoutChange}
    >
      <div className="space-y-4 p-6">
        <DashboardToolbar />
        <DashboardGrid />
      </div>
    </DashboardBuilderProvider>
  );
}

export function DashboardBuilder() {
  return (
    <DashboardFilterProvider>
      <DashboardBuilderInner />
    </DashboardFilterProvider>
  );
}
