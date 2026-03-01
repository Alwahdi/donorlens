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
    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-border">
      <div className="flex items-center gap-2 flex-1">
        {left}
        {children}
      </div>
      {right && <div className="flex items-center gap-2">{right}</div>}
    </div>
  );
}
