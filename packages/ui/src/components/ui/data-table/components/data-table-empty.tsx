'use client';

import type { ReactNode } from 'react';

// ---------------------------------------------------------------------------
// Empty state component
// ---------------------------------------------------------------------------

interface DataTableEmptyProps {
  colSpan: number;
  children?: ReactNode;
}

export function DataTableEmpty({ colSpan, children }: DataTableEmptyProps) {
  return (
    <tr>
      <td colSpan={colSpan} className="h-24 text-center text-muted-foreground">
        {children ?? 'No results.'}
      </td>
    </tr>
  );
}
