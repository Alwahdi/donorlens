'use client';

import { ReactNode } from 'react';
import { LucideIcon } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface EmptyStateProps {
  icon?: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon: Icon, title, description, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center py-16 px-4 text-center', className)}
    >
      {Icon && (
        <div className="mb-3">
          <Icon className="h-8 w-8 text-muted-foreground/40" />
        </div>
      )}

      <h3 className="text-sm font-medium mb-1">{title}</h3>

      {description && <p className="text-sm text-muted-foreground max-w-md mb-4">{description}</p>}

      {action && <div>{action}</div>}
    </div>
  );
}
