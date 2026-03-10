'use client';

import type { ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Toolbar component (search, filters summary, column toggle, views)
// ---------------------------------------------------------------------------

interface DataTableToolbarProps {
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
}

export function DataTableToolbar({ left, right, children }: DataTableToolbarProps) {
  if (!left && !right && !children) return null;

  return (
    <div className="flex items-center justify-between gap-3 mb-4">
      <div className="flex items-center gap-2 flex-1">
        {left}
        {children}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}
