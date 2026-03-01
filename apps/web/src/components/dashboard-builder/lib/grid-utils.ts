import type { WidgetInstance } from '@dl/api';

export const GRID_COLS = 12;
export const ROW_HEIGHT_PX = 100;
export const GAP_PX = 12;

export function widgetsOverlap(a: WidgetInstance, b: WidgetInstance): boolean {
  if (a.id === b.id) return false;
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function hasAnyOverlap(widget: WidgetInstance, widgets: WidgetInstance[]): boolean {
  return widgets.some((w) => widgetsOverlap(widget, w));
}

export function clampWidget(widget: WidgetInstance, cols: number = GRID_COLS): WidgetInstance {
  const w = Math.min(widget.w, cols);
  const x = Math.min(widget.x, cols - w);
  return { ...widget, x: Math.max(0, x), y: Math.max(0, widget.y), w };
}

export function findNextAvailableY(widgets: WidgetInstance[]): number {
  if (widgets.length === 0) return 0;
  return Math.max(...widgets.map((w) => w.y + w.h));
}

export function responsiveColumns(width: number): number {
  if (width >= 1280) return 12;
  if (width >= 768) return 6;
  return 1;
}

export function deriveResponsiveLayout(
  widgets: WidgetInstance[],
  cols: number
): WidgetInstance[] {
  if (cols === 12) return widgets;

  const sorted = [...widgets].sort((a, b) => a.y - b.y || a.x - b.x);
  let currentY = 0;

  return sorted.map((w) => {
    const clamped = clampWidget({ ...w, x: 0, y: currentY, w: Math.min(w.w, cols) }, cols);
    currentY = clamped.y + clamped.h;
    return clamped;
  });
}
