'use client';

import { useRef, useCallback, useState } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical, X } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { Button } from '@dl/ui/components/ui/button';
import type { WidgetInstance } from '@dl/api';
import { WidgetRenderer } from './WidgetRenderer';
import { useDashboardBuilder } from './contexts/DashboardBuilderContext';
import { ROW_HEIGHT_PX, GAP_PX, GRID_COLS } from './lib/grid-utils';

interface DashboardGridItemProps {
  widget: WidgetInstance;
}

export function DashboardGridItem({ widget }: DashboardGridItemProps) {
  const { editMode, removeWidget, resizeWidget } = useDashboardBuilder();
  const [isResizing, setIsResizing] = useState(false);

  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widget.id,
    disabled: !editMode,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    gridColumn: `${widget.x + 1} / span ${widget.w}`,
    gridRow: `${widget.y + 1} / span ${widget.h}`,
    minHeight: `${widget.h * ROW_HEIGHT_PX + (widget.h - 1) * GAP_PX}px`,
  };

  const resizeRef = useRef<HTMLDivElement>(null);

  const handleResizeStart = useCallback(
    (e: React.PointerEvent) => {
      if (!editMode) return;
      e.preventDefault();
      e.stopPropagation();
      setIsResizing(true);

      const startX = e.clientX;
      const startY = e.clientY;
      const startW = widget.w;
      const startH = widget.h;
      const cellWidth = (resizeRef.current?.parentElement?.clientWidth ?? 960) / GRID_COLS;
      const cellHeight = ROW_HEIGHT_PX + GAP_PX;

      const onMove = (ev: PointerEvent) => {
        const dx = ev.clientX - startX;
        const dy = ev.clientY - startY;
        const newW = Math.max(
          1,
          Math.min(GRID_COLS - widget.x, startW + Math.round(dx / cellWidth))
        );
        const newH = Math.max(1, Math.min(8, startH + Math.round(dy / cellHeight)));
        if (newW !== widget.w || newH !== widget.h) {
          resizeWidget(widget.id, newW, newH);
        }
      };

      const onUp = () => {
        setIsResizing(false);
        document.removeEventListener('pointermove', onMove);
        document.removeEventListener('pointerup', onUp);
      };

      document.addEventListener('pointermove', onMove);
      document.addEventListener('pointerup', onUp);
    },
    [editMode, widget, resizeWidget]
  );

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={cn(
        'group relative rounded-lg transition-shadow',
        isDragging && 'z-50 opacity-80 shadow-lg',
        editMode && !isDragging && 'ring-1 ring-border/50 hover:ring-primary/40',
        isResizing && 'ring-2 ring-primary/50'
      )}
    >
      {editMode && (
        <div className="absolute -top-2 -right-2 z-20 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <Button
            variant="ghost"
            size="icon-xs"
            className="h-6 w-6 rounded-full bg-destructive text-destructive-foreground shadow-md hover:bg-destructive/90"
            onClick={() => removeWidget(widget.id)}
            aria-label={`Remove ${widget.type} widget`}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        </div>
      )}

      {editMode && (
        <div
          className="absolute top-1/2 left-1.5 z-20 -translate-y-1/2 cursor-grab active:cursor-grabbing rounded bg-background/90 p-0.5 shadow-sm border border-border/50 opacity-0 group-hover:opacity-100 transition-opacity"
          aria-label="Drag to reorder widget"
          {...attributes}
          {...listeners}
        >
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>
      )}

      <div className={cn('h-full w-full overflow-hidden', editMode && 'pointer-events-none')}>
        <WidgetRenderer type={widget.type} />
      </div>

      {editMode && (
        <div
          ref={resizeRef}
          className="absolute bottom-0.5 right-0.5 z-20 h-5 w-5 cursor-se-resize opacity-0 group-hover:opacity-100 transition-opacity"
          onPointerDown={handleResizeStart}
          aria-label="Resize widget"
          role="separator"
          aria-orientation="horizontal"
        >
          <svg
            className="h-5 w-5 text-muted-foreground/70"
            viewBox="0 0 16 16"
            fill="currentColor"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="1.5" />
            <circle cx="8" cy="12" r="1.5" />
            <circle cx="12" cy="8" r="1.5" />
          </svg>
        </div>
      )}
    </div>
  );
}
