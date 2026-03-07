'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button } from '@dl/ui/components/ui/button';
import { Pencil, Undo2, RotateCcw, Check } from 'lucide-react';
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
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-semibold">Dashboard</h1>
        <DashboardFilterBar />
      </div>

      <div className="flex items-center gap-2">
        <DashboardTemplates />
        {editMode && (
          <>
            <WidgetCatalog />
            <Button
              variant="ghost"
              size="sm"
              onClick={undo}
              disabled={!canUndo}
              className="gap-1.5"
            >
              <Undo2 className="h-4 w-4" />
              Undo
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="gap-1.5 text-muted-foreground"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
          </>
        )}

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
    if (initialData) return;

    // Load priority: API > localStorage > default
    if (!isLoading) {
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
    }
  }, [isLoading, serverLayout, initialData]);

  if (!initialData) {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-7 w-32 rounded bg-muted/30 animate-pulse" />
          <div className="h-8 w-24 rounded bg-muted/30 animate-pulse" />
        </div>
        <div className="grid grid-cols-4 gap-3">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-20 rounded-lg bg-muted/30 animate-pulse" />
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
