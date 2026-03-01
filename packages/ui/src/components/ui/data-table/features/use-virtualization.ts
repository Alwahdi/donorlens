'use client';

import { useRef, useMemo } from 'react';

// ---------------------------------------------------------------------------
// (26) Row virtualization hook
//
// Note: This provides a lightweight virtualization abstraction.
// For full @tanstack/react-virtual integration, consumers can use
// the virtualizer directly with the table instance from context.
// ---------------------------------------------------------------------------

export interface UseVirtualizationOptions {
  enabled?: boolean;
  rowCount: number;
  estimateRowHeight?: number;
  overscan?: number;
}

export interface VirtualRow {
  index: number;
  start: number;
  size: number;
}

export interface UseVirtualizationReturn {
  containerRef: React.RefObject<HTMLDivElement | null>;
  isEnabled: boolean;
  totalHeight: number;
  virtualRows: VirtualRow[];
}

export function useVirtualization(options: UseVirtualizationOptions): UseVirtualizationReturn {
  const { enabled = false, rowCount, estimateRowHeight = 40, overscan = 5 } = options;
  const containerRef = useRef<HTMLDivElement>(null);

  const virtualRows = useMemo((): VirtualRow[] => {
    if (!enabled) {
      // When not virtualized, render all rows
      return Array.from({ length: rowCount }, (_, i) => ({
        index: i,
        start: i * estimateRowHeight,
        size: estimateRowHeight,
      }));
    }

    // Simple windowed virtualization based on container scroll position
    // Full implementation would use @tanstack/react-virtual
    const container = containerRef.current;
    if (!container) {
      return Array.from({ length: Math.min(rowCount, overscan * 2) }, (_, i) => ({
        index: i,
        start: i * estimateRowHeight,
        size: estimateRowHeight,
      }));
    }

    const scrollTop = container.scrollTop;
    const clientHeight = container.clientHeight;

    const startIndex = Math.max(0, Math.floor(scrollTop / estimateRowHeight) - overscan);
    const endIndex = Math.min(
      rowCount - 1,
      Math.ceil((scrollTop + clientHeight) / estimateRowHeight) + overscan
    );

    const rows: VirtualRow[] = [];
    for (let i = startIndex; i <= endIndex; i++) {
      rows.push({
        index: i,
        start: i * estimateRowHeight,
        size: estimateRowHeight,
      });
    }

    return rows;
  }, [enabled, rowCount, estimateRowHeight, overscan, containerRef]);

  const totalHeight = rowCount * estimateRowHeight;

  return { containerRef, isEnabled: enabled, totalHeight, virtualRows };
}
