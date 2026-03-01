'use client';

import { type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PageShellProps {
  children: ReactNode;
  className?: string;
}

/**
 * PageShell provides the consistent page wrapper for all dashboard pages.
 * Every page within the (dashboard) route group should use this component.
 */
export function PageShell({ children, className }: PageShellProps) {
  return <div className={cn('w-full space-y-6', className)}>{children}</div>;
}
