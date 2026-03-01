'use client';

import {
  createContext,
  useContext,
  useState,
  useCallback,
  useRef,
  type ReactNode,
} from 'react';
import type { WidgetInstance } from '@dl/api';
import { DEFAULT_WIDGETS, getCatalogEntry } from '../lib/widget-registry';
import { hasAnyOverlap, clampWidget, findNextAvailableY, GRID_COLS } from '../lib/grid-utils';

const MAX_WIDGETS = 30;
const MAX_UNDO = 20;

interface DashboardBuilderContextValue {
  widgets: WidgetInstance[];
  globalFilters: Record<string, unknown>;
  editMode: boolean;
  canUndo: boolean;
  setWidgets: (widgets: WidgetInstance[]) => void;
  setGlobalFilters: (filters: Record<string, unknown>) => void;
  toggleEditMode: () => void;
  setEditMode: (mode: boolean) => void;
  addWidget: (type: string) => void;
  removeWidget: (id: string) => void;
  moveWidget: (id: string, x: number, y: number) => boolean;
  resizeWidget: (id: string, w: number, h: number) => boolean;
  updateWidgetConfig: (id: string, config: Record<string, unknown>) => void;
  undo: () => void;
  resetToDefault: () => void;
  isDirty: boolean;
}

const DashboardBuilderContext = createContext<DashboardBuilderContextValue | null>(null);

export function DashboardBuilderProvider({
  children,
  initialWidgets,
  initialFilters,
  onLayoutChange,
}: {
  children: ReactNode;
  initialWidgets?: WidgetInstance[];
  initialFilters?: Record<string, unknown>;
  onLayoutChange?: (widgets: WidgetInstance[], filters: Record<string, unknown>) => void;
}) {
  const [widgets, setWidgetsState] = useState<WidgetInstance[]>(
    initialWidgets ?? DEFAULT_WIDGETS
  );
  const [globalFilters, setGlobalFiltersState] = useState<Record<string, unknown>>(
    initialFilters ?? {}
  );
  const [editMode, setEditMode] = useState(false);
  const [isDirty, setIsDirty] = useState(false);
  const undoStack = useRef<WidgetInstance[][]>([]);

  const pushUndo = useCallback((current: WidgetInstance[]) => {
    undoStack.current = [...undoStack.current.slice(-(MAX_UNDO - 1)), current];
  }, []);

  const setWidgets = useCallback(
    (next: WidgetInstance[]) => {
      setWidgetsState((prev) => {
        pushUndo(prev);
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const setGlobalFilters = useCallback(
    (filters: Record<string, unknown>) => {
      setGlobalFiltersState(filters);
      setIsDirty(true);
      onLayoutChange?.(widgets, filters);
    },
    [widgets, onLayoutChange]
  );

  const toggleEditMode = useCallback(() => setEditMode((m) => !m), []);

  const addWidget = useCallback(
    (type: string) => {
      setWidgetsState((prev) => {
        if (prev.length >= MAX_WIDGETS) return prev;
        const entry = getCatalogEntry(type);
        if (!entry) return prev;
        pushUndo(prev);

        const newWidget: WidgetInstance = {
          id: `widget-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          type: entry.type,
          x: 0,
          y: findNextAvailableY(prev),
          w: entry.defaultW,
          h: entry.defaultH,
        };

        const clamped = clampWidget(newWidget, GRID_COLS);
        const next = [...prev, clamped];
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const removeWidget = useCallback(
    (id: string) => {
      setWidgetsState((prev) => {
        pushUndo(prev);
        const next = prev.filter((w) => w.id !== id);
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const moveWidget = useCallback(
    (id: string, x: number, y: number): boolean => {
      let accepted = false;
      setWidgetsState((prev) => {
        const idx = prev.findIndex((w) => w.id === id);
        if (idx === -1) return prev;
        const moved = clampWidget({ ...prev[idx], x, y }, GRID_COLS);
        const others = prev.filter((w) => w.id !== id);
        if (hasAnyOverlap(moved, others)) return prev;

        pushUndo(prev);
        accepted = true;
        const next = [...others, moved].sort((a, b) => a.y - b.y || a.x - b.x);
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
      return accepted;
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const resizeWidget = useCallback(
    (id: string, w: number, h: number): boolean => {
      let accepted = false;
      setWidgetsState((prev) => {
        const idx = prev.findIndex((wi) => wi.id === id);
        if (idx === -1) return prev;
        const resized = clampWidget({ ...prev[idx], w, h }, GRID_COLS);
        const others = prev.filter((wi) => wi.id !== id);
        if (hasAnyOverlap(resized, others)) return prev;

        pushUndo(prev);
        accepted = true;
        const next = [...others, resized].sort((a, b) => a.y - b.y || a.x - b.x);
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
      return accepted;
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const updateWidgetConfig = useCallback(
    (id: string, config: Record<string, unknown>) => {
      setWidgetsState((prev) => {
        pushUndo(prev);
        const next = prev.map((w) =>
          w.id === id ? { ...w, config: { ...w.config, ...config } } : w
        );
        setIsDirty(true);
        onLayoutChange?.(next, globalFilters);
        return next;
      });
    },
    [pushUndo, globalFilters, onLayoutChange]
  );

  const undo = useCallback(() => {
    const stack = undoStack.current;
    if (stack.length === 0) return;
    const previous = stack[stack.length - 1];
    undoStack.current = stack.slice(0, -1);
    setWidgetsState(previous);
    setIsDirty(true);
    onLayoutChange?.(previous, globalFilters);
  }, [globalFilters, onLayoutChange]);

  const resetToDefault = useCallback(() => {
    pushUndo(widgets);
    setWidgetsState(DEFAULT_WIDGETS);
    setGlobalFiltersState({});
    setIsDirty(true);
    onLayoutChange?.(DEFAULT_WIDGETS, {});
  }, [widgets, pushUndo, onLayoutChange]);

  return (
    <DashboardBuilderContext.Provider
      value={{
        widgets,
        globalFilters,
        editMode,
        canUndo: undoStack.current.length > 0,
        setWidgets,
        setGlobalFilters,
        toggleEditMode,
        setEditMode,
        addWidget,
        removeWidget,
        moveWidget,
        resizeWidget,
        updateWidgetConfig,
        undo,
        resetToDefault,
        isDirty,
      }}
    >
      {children}
    </DashboardBuilderContext.Provider>
  );
}

export function useDashboardBuilder() {
  const ctx = useContext(DashboardBuilderContext);
  if (!ctx) throw new Error('useDashboardBuilder must be used within DashboardBuilderProvider');
  return ctx;
}
