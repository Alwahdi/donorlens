'use client';

import { Inbox, SearchX } from 'lucide-react';

interface DataTableEmptyStateProps {
  hasFilters: boolean;
  entityName?: string;
  onClearFilters?: () => void;
  icon?: React.ComponentType<{ className?: string }>;
}

export function DataTableEmptyState({
  hasFilters,
  entityName = 'items',
  onClearFilters,
  icon,
}: DataTableEmptyStateProps) {
  if (hasFilters) {
    const Icon = icon ?? SearchX;
    return (
      <div className="flex flex-col items-center justify-center py-16">
        <Icon className="h-12 w-12 text-muted-foreground/40" />
        <p className="text-sm font-medium text-foreground mt-3">No matching {entityName}</p>
        <p className="text-xs text-muted-foreground mt-1">
          Try adjusting your filters or search terms
        </p>
        {onClearFilters && (
          <button
            type="button"
            className="text-xs text-primary hover:underline mt-3"
            onClick={onClearFilters}
          >
            Clear filters
          </button>
        )}
      </div>
    );
  }

  const Icon = icon ?? Inbox;
  return (
    <div className="flex flex-col items-center justify-center py-16">
      <Icon className="h-12 w-12 text-muted-foreground/40" />
      <p className="text-sm font-medium text-foreground mt-3">No {entityName} yet</p>
      <p className="text-xs text-muted-foreground mt-1">
        Get started by creating your first {entityName}
      </p>
    </div>
  );
}
