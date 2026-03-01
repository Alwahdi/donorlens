'use client';

import { ReactNode } from 'react';
import { cn } from '../../../lib/utils';

export interface QuickAction {
  key: string;
  label: string;
  icon?: ReactNode;
  onClick?: () => void;
  href?: string;
  variant?: 'default' | 'primary' | 'outline';
}

interface QuickActionsProps {
  title?: string;
  actions: QuickAction[];
  className?: string;
}

/**
 * Quick actions component for hub sidebars.
 * Shows a list of actionable buttons.
 */
export function QuickActions({ title = 'Quick Actions', actions, className }: QuickActionsProps) {
  return (
    <div className={cn('space-y-3', className)}>
      <h3 className="text-sm font-medium text-foreground">{title}</h3>
      <div className="space-y-2">
        {actions.map((action) => (
          <button
            key={action.key}
            onClick={action.onClick}
            className={cn(
              'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm transition-colors',
              'hover:bg-accent hover:text-accent-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              action.variant === 'primary' &&
                'bg-primary text-primary-foreground hover:bg-primary/90',
              action.variant === 'outline' && 'border border-input bg-background'
            )}
          >
            {action.icon && (
              <span className="flex h-4 w-4 items-center justify-center">{action.icon}</span>
            )}
            <span>{action.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
