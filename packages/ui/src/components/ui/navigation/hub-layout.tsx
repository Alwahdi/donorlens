'use client';

import { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

interface HubLayoutProps {
  header?: ReactNode;
  sidebar?: ReactNode;
  children: ReactNode;
  className?: string;
}

/**
 * Layout component for hub pages.
 * Provides a consistent structure with optional header and sidebar.
 *
 * Usage:
 * ```tsx
 * <HubLayout
 *   header={<HubHeader title="Fundraising" />}
 *   sidebar={<QuickActions />}
 * >
 *   <YourContent />
 * </HubLayout>
 * ```
 */
export function HubLayout({ header, sidebar, children, className }: HubLayoutProps) {
  return (
    <div className={cn('flex h-full flex-col', className)}>
      {/* Header */}
      {header}

      {/* Body with optional sidebar */}
      <div className="flex flex-1 overflow-hidden">
        {sidebar && (
          <aside className="w-64 shrink-0 overflow-auto border-r border-border bg-muted/30 p-4">
            {sidebar}
          </aside>
        )}

        {/* Main content */}
        <main className="flex-1 overflow-auto">{children}</main>
      </div>
    </div>
  );
}
