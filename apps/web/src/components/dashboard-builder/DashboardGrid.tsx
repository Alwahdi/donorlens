'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  DndContext,
  type DragEndEvent,
  DragOverlay,
} from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy } from '@dnd-kit/sortable';
import { useDashboardBuilder } from './contexts/DashboardBuilderContext';
import { useDashboardDnd } from './hooks/useDashboardDnd';
import { DashboardGridItem } from './DashboardGridItem';
import { WidgetRenderer } from './WidgetRenderer';
import { responsiveColumns, deriveResponsiveLayout, GRID_COLS, ROW_HEIGHT_PX, GAP_PX } from './lib/grid-utils';
import type { WidgetInstance } from '@dl/api';

export function DashboardGrid() {
  const { widgets, editMode, moveWidget } = useDashboardBuilder();
  const { sensors, collisionDetection } = useDashboardDnd();
  const [cols, setCols] = useState(GRID_COLS);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    const update = () => setCols(responsiveColumns(window.innerWidth));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  const displayWidgets = cols === GRID_COLS ? widgets : deriveResponsiveLayout(widgets, cols);
  const maxRow = Math.max(0, ...displayWidgets.map((w) => w.y + w.h));

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      setActiveId(null);
      if (!event.over) return;

      const activeWidget = widgets.find((w) => w.id === event.active.id);
      if (!activeWidget) return;

      // Calculate grid-cell delta from pixel delta
      const gridRef = document.getElementById('dashboard-grid');
      if (!gridRef) return;
      const cellWidth = gridRef.clientWidth / GRID_COLS;
      const cellHeight = ROW_HEIGHT_PX + GAP_PX;

      const dx = Math.round((event.delta.x) / cellWidth);
      const dy = Math.round((event.delta.y) / cellHeight);

      if (dx === 0 && dy === 0) return;

      moveWidget(
        activeWidget.id,
        Math.max(0, Math.min(GRID_COLS - activeWidget.w, activeWidget.x + dx)),
        Math.max(0, activeWidget.y + dy)
      );
    },
    [widgets, moveWidget]
  );

  const activeWidget = activeId ? widgets.find((w) => w.id === activeId) : null;

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={(e) => setActiveId(e.active.id as string)}
      onDragEnd={handleDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <SortableContext items={displayWidgets.map((w) => w.id)} strategy={rectSortingStrategy}>
        <div
          id="dashboard-grid"
          className="grid gap-3"
          style={{
            gridTemplateColumns: `repeat(${cols}, 1fr)`,
            gridAutoRows: `${ROW_HEIGHT_PX}px`,
            minHeight: `${maxRow * (ROW_HEIGHT_PX + GAP_PX)}px`,
          }}
        >
          {displayWidgets.map((widget) => (
            <DashboardGridItem key={widget.id} widget={widget} />
          ))}
        </div>
      </SortableContext>

      <DragOverlay>
        {activeWidget && (
          <div
            className="rounded-lg border border-primary/30 bg-background/95 shadow-xl opacity-90"
            style={{
              width: `${(activeWidget.w / GRID_COLS) * 100}%`,
              height: `${activeWidget.h * ROW_HEIGHT_PX + (activeWidget.h - 1) * GAP_PX}px`,
            }}
          >
            <WidgetRenderer type={activeWidget.type} />
          </div>
        )}
      </DragOverlay>
    </DndContext>
  );
}
