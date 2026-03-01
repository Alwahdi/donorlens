'use client';

import { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

interface HubHeaderProps {
  title: string;
  icon?: ReactNode;
  description?: string;
  actions?: ReactNode;
  tabs?: ReactNode;
  className?: string;
}

/**
 * Header component for hub pages.
 * Shows title, optional icon, description, and action buttons.
 */
export function HubHeader({ title, icon, description, actions, tabs, className }: HubHeaderProps) {
  return (
    <div className={cn('flex flex-col border-b border-border', className)}>
      {/* Title row */}
      <div className="flex items-center justify-between gap-4 px-6 py-4">
        <div className="flex items-center gap-3">
          {icon && (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
              {icon}
            </div>
          )}
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
        </div>

        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>

      {/* Tabs row (if provided) */}
      {tabs && tabs}
    </div>
  );
}
