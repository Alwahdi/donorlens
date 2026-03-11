'use client';

import { X, Loader2 } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@dl/ui/lib/utils';

export interface BulkAction {
  id: string;
  label: string;
  icon: React.ElementType;
  variant?: 'default' | 'destructive' | 'outline';
  onClick: () => void;
  loading?: boolean;
}

interface BulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  actions: BulkAction[];
  className?: string;
}

export function BulkActionBar({
  selectedCount,
  onClearSelection,
  actions,
  className,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      className={cn(
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-50',
        'flex items-center gap-3 rounded-xl border bg-background/95 backdrop-blur-sm shadow-lg px-4 py-3',
        className
      )}
    >
      <Badge variant="secondary" className="text-xs font-medium">
        {selectedCount} selected
      </Badge>
      <div className="h-4 w-px bg-border" />
      <div className="flex items-center gap-2">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Button
              key={action.id}
              variant={action.variant ?? 'outline'}
              size="sm"
              className="h-8 text-xs gap-1.5"
              onClick={action.onClick}
              disabled={action.loading}
            >
              {action.loading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Icon className="h-3.5 w-3.5" />
              )}
              {action.label}
            </Button>
          );
        })}
      </div>
      <div className="h-4 w-px bg-border" />
      <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onClearSelection}>
        <X className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
