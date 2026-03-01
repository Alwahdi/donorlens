'use client';

import { LayoutGrid, Check } from 'lucide-react';
import type { SavedView } from '../types';
import { cn } from '../../../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';

// ---------------------------------------------------------------------------
// Saved views dropdown
// ---------------------------------------------------------------------------

interface DataTableViewSwitcherProps {
  views: SavedView[];
  activeViewId: string | null;
  onSelectView: (viewId: string | null) => void;
}

export function DataTableViewSwitcher({
  views,
  activeViewId,
  onSelectView,
}: DataTableViewSwitcherProps) {
  if (views.length === 0) return null;

  const activeView = views.find((v) => v.id === activeViewId);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button className="flex items-center gap-1.5 px-2 py-1 min-h-8 text-xs rounded-md border border-border hover:bg-muted transition-colors">
          <LayoutGrid className="h-3.5 w-3.5" />
          {activeView ? activeView.name : 'Views'}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-48 p-2" align="end">
        <div className="space-y-0.5">
          <button
            className={cn(
              'w-full flex items-center justify-between px-2 py-1.5 min-h-8 text-xs rounded hover:bg-muted transition-colors text-left',
              !activeViewId && 'bg-primary/10 text-primary'
            )}
            onClick={() => onSelectView(null)}
          >
            Default
            {!activeViewId && <Check className="h-3.5 w-3.5" />}
          </button>
          {views.map((view) => (
            <button
              key={view.id}
              className={cn(
                'w-full flex items-center justify-between px-2 py-1.5 min-h-8 text-xs rounded hover:bg-muted transition-colors text-left',
                activeViewId === view.id && 'bg-primary/10 text-primary'
              )}
              onClick={() => onSelectView(view.id)}
            >
              <span className="truncate">{view.name}</span>
              {activeViewId === view.id && <Check className="h-3.5 w-3.5" />}
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
