'use client';

import { useState, useCallback } from 'react';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
  Button,
  Input,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from '@dl/ui/components/ui';
import { Bookmark, BookmarkPlus, Trash2, Check, Loader2, ChevronDown, Star } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { toast } from 'sonner';
import {
  useSavedViewsQuery,
  useSavedViewMutations,
  type SavedView,
  type SavedViewState,
} from '@dl/api';

interface SavedViewsPopoverProps {
  currentState: SavedViewState;
  activeViewId: string | null;
  onApplyView: (viewId: string, state: SavedViewState) => void;
  onClearView: () => void;
}

function FilterSummary({ state }: { state: SavedViewState }) {
  const parts: string[] = [];
  if (state.columnFilters?.length) {
    parts.push(`${state.columnFilters.length} filter${state.columnFilters.length > 1 ? 's' : ''}`);
  }
  if (state.sorting?.length) {
    parts.push(`sorted by ${state.sorting[0]?.id ?? 'default'}`);
  }
  if (state.globalFilter) {
    parts.push(`"${state.globalFilter}"`);
  }
  return (
    <span className="text-[10px] text-muted-foreground truncate">
      {parts.length > 0 ? parts.join(' / ') : 'Default view'}
    </span>
  );
}

export function SavedViewsPopover({
  currentState,
  activeViewId,
  onApplyView,
  onClearView,
}: SavedViewsPopoverProps) {
  const [open, setOpen] = useState(false);
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [viewName, setViewName] = useState('');

  const { data: views = [], isLoading } = useSavedViewsQuery('donors');
  const { create, remove } = useSavedViewMutations('donors');

  const handleSave = useCallback(async () => {
    if (!viewName.trim()) return;
    try {
      const newView = await create.mutateAsync({
        module: 'donors',
        name: viewName.trim(),
        state: currentState,
      });
      toast.success('View saved');
      setViewName('');
      setSaveDialogOpen(false);
      onApplyView(newView.id, newView.state);
    } catch {
      toast.error('Failed to save view');
    }
  }, [viewName, currentState, create, onApplyView]);

  const handleDelete = useCallback(
    async (e: React.MouseEvent, viewId: string) => {
      e.stopPropagation();
      try {
        await remove.mutateAsync(viewId);
        toast.success('View deleted');
        if (activeViewId === viewId) onClearView();
      } catch {
        toast.error('Failed to delete view');
      }
    },
    [remove, activeViewId, onClearView]
  );

  const handleApply = useCallback(
    (view: SavedView) => {
      onApplyView(view.id, view.state);
      setOpen(false);
    },
    [onApplyView]
  );

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            className={cn(
              'gap-1.5 text-[12px] h-8',
              activeViewId && 'border-primary/30 bg-primary/5 text-primary'
            )}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Views</span>
            <ChevronDown className="h-3 w-3 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-0" sideOffset={4}>
          <div className="px-3 py-2.5 border-b">
            <p className="text-[12px] font-semibold text-foreground">Saved Views</p>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Save and restore filter configurations
            </p>
          </div>

          <div className="max-h-64 overflow-y-auto py-1">
            {isLoading ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : views.length === 0 ? (
              <div className="px-3 py-6 text-center">
                <Bookmark className="h-5 w-5 mx-auto mb-1.5 text-muted-foreground/40" />
                <p className="text-[12px] text-muted-foreground">No saved views yet</p>
              </div>
            ) : (
              views.map((view) => (
                <button
                  key={view.id}
                  onClick={() => handleApply(view)}
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-2 text-left transition-colors',
                    'hover:bg-accent/50 focus-visible:outline-none focus-visible:bg-accent',
                    activeViewId === view.id && 'bg-accent/30'
                  )}
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      {view.isDefault && (
                        <Star className="h-3 w-3 shrink-0 fill-amber-400 text-amber-400" />
                      )}
                      <span className="text-[13px] font-medium text-foreground truncate">
                        {view.name}
                      </span>
                      {activeViewId === view.id && (
                        <Check className="h-3 w-3 shrink-0 text-primary" />
                      )}
                    </div>
                    <FilterSummary state={view.state} />
                  </div>
                  <button
                    onClick={(e) => handleDelete(e, view.id)}
                    className="shrink-0 p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive transition-all [.group:hover_&]:opacity-100"
                    aria-label={`Delete ${view.name}`}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </button>
              ))
            )}
          </div>

          <div className="border-t p-2 space-y-1">
            {activeViewId && (
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-[12px] h-7"
                onClick={() => {
                  onClearView();
                  setOpen(false);
                }}
              >
                Clear active view
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-[12px] h-7 gap-1.5"
              onClick={() => {
                setOpen(false);
                setSaveDialogOpen(true);
              }}
            >
              <BookmarkPlus className="h-3.5 w-3.5" />
              Save current filters as view
            </Button>
          </div>
        </PopoverContent>
      </Popover>

      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[15px]">Save View</DialogTitle>
            <DialogDescription className="text-[13px]">
              Save the current filter and sort configuration for quick access.
            </DialogDescription>
          </DialogHeader>
          <div className="py-2">
            <Input
              value={viewName}
              onChange={(e) => setViewName(e.target.value)}
              placeholder="e.g. High-value lapsed donors"
              className="text-[13px]"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter' && viewName.trim()) handleSave();
              }}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" size="sm" onClick={() => setSaveDialogOpen(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={!viewName.trim() || create.isPending}>
              {create.isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
