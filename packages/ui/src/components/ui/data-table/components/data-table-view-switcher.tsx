'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { LayoutGrid, Check, Plus, Pencil, Trash2, Star, X, Share2 } from 'lucide-react';
import type { SavedView } from '../types';
import { cn } from '../../../../lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../../popover';

interface DataTableViewSwitcherProps {
  views: SavedView[];
  activeViewId: string | null;
  onSelectView: (viewId: string | null) => void;
  onSaveView?: (name: string, description?: string) => void;
  onDeleteView?: (viewId: string) => void;
  onRenameView?: (viewId: string, name: string) => void;
}

export function DataTableViewSwitcher({
  views,
  activeViewId,
  onSelectView,
  onSaveView,
  onDeleteView,
  onRenameView,
}: DataTableViewSwitcherProps) {
  const [open, setOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCreating) setTimeout(() => inputRef.current?.focus(), 0);
  }, [isCreating]);

  useEffect(() => {
    if (editingId) setTimeout(() => editInputRef.current?.focus(), 0);
  }, [editingId]);

  const resetState = useCallback(() => {
    setIsCreating(false);
    setNewName('');
    setEditingId(null);
    setEditName('');
    setConfirmDeleteId(null);
  }, []);

  const handleOpenChange = useCallback(
    (next: boolean) => {
      if (!next) resetState();
      setOpen(next);
    },
    [resetState]
  );

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed || !onSaveView) return;
    onSaveView(trimmed);
    setNewName('');
    setIsCreating(false);
  };

  const handleRename = (viewId: string) => {
    const trimmed = editName.trim();
    if (!trimmed || !onRenameView) return;
    onRenameView(viewId, trimmed);
    setEditingId(null);
    setEditName('');
  };

  const handleDelete = (viewId: string) => {
    onDeleteView?.(viewId);
    setConfirmDeleteId(null);
    if (activeViewId === viewId) onSelectView(null);
  };

  const handleSelectView = (viewId: string | null) => {
    onSelectView(viewId);
    setOpen(false);
    resetState();
  };

  const activeView = views.find((v) => v.id === activeViewId);
  const userViews = views.filter((v) => !v.isPreset);
  const presetViews = views.filter((v) => v.isPreset);

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <button
          className={cn(
            'flex items-center gap-1.5 px-2.5 py-1 min-h-8 text-xs rounded-md border transition-colors',
            activeViewId
              ? 'border-primary/30 bg-primary/5 text-primary hover:bg-primary/10'
              : 'border-border hover:bg-muted'
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span className="max-w-[120px] truncate">{activeView ? activeView.name : 'Views'}</span>
          {activeViewId && (
            <span
              role="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelectView(null);
              }}
              className="ml-0.5 rounded-sm p-0.5 hover:bg-primary/20"
            >
              <X className="h-3 w-3" />
            </span>
          )}
        </button>
      </PopoverTrigger>

      <PopoverContent
        className="w-64 p-0"
        align="end"
        onInteractOutside={(e) => {
          if (isCreating || editingId || confirmDeleteId) {
            e.preventDefault();
          }
        }}
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-3 py-2">
          <span className="text-xs font-semibold text-foreground">Saved Views</span>
          {onSaveView && !isCreating && (
            <button
              onClick={() => setIsCreating(true)}
              className="flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/10 transition-colors"
            >
              <Plus className="h-3 w-3" />
              Save Current
            </button>
          )}
        </div>

        {/* Create view form — shown at top when active */}
        {isCreating && (
          <div className="border-b border-border p-2">
            <input
              ref={inputRef}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleCreate();
                if (e.key === 'Escape') {
                  setIsCreating(false);
                  setNewName('');
                }
              }}
              placeholder="View name..."
              className="w-full rounded-md border border-border bg-background px-2.5 py-1.5 text-xs outline-none focus:border-primary placeholder:text-muted-foreground"
            />
            <div className="flex items-center justify-end gap-1.5 mt-1.5">
              <button
                onClick={() => {
                  setIsCreating(false);
                  setNewName('');
                }}
                className="rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleCreate}
                disabled={!newName.trim()}
                className="rounded-md bg-primary px-2.5 py-1 text-[11px] font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50"
              >
                Save View
              </button>
            </div>
          </div>
        )}

        <div className="max-h-[320px] overflow-y-auto p-1.5">
          {/* Default view */}
          <button
            className={cn(
              'w-full flex items-center justify-between px-2.5 py-2 text-xs rounded-md transition-colors text-left',
              !activeViewId
                ? 'bg-primary/8 text-primary font-medium'
                : 'hover:bg-muted text-foreground'
            )}
            onClick={() => handleSelectView(null)}
          >
            <span className="flex items-center gap-2">
              <Star className="h-3.5 w-3.5 text-muted-foreground" />
              All
            </span>
            {!activeViewId && <Check className="h-3.5 w-3.5" />}
          </button>

          {/* User views */}
          {userViews.length > 0 && (
            <>
              <div className="px-2.5 pt-3 pb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  My Views
                </span>
              </div>
              {userViews.map((view) => (
                <div key={view.id} className="group/view relative">
                  {editingId === view.id ? (
                    <div className="flex items-center gap-1 px-1.5 py-1">
                      <input
                        ref={editInputRef}
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRename(view.id);
                          if (e.key === 'Escape') setEditingId(null);
                        }}
                        className="flex-1 rounded-md border border-border bg-background px-2 py-1 text-xs outline-none focus:border-primary"
                      />
                      <button
                        onClick={() => handleRename(view.id)}
                        className="rounded-md p-1 text-primary hover:bg-primary/10"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : confirmDeleteId === view.id ? (
                    <div className="flex items-center justify-between px-2.5 py-2">
                      <span className="text-[11px] text-destructive">Delete this view?</span>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleDelete(view.id)}
                          className="rounded-md px-2 py-0.5 text-[11px] font-medium text-destructive bg-destructive/10 hover:bg-destructive/20"
                        >
                          Delete
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-md px-2 py-0.5 text-[11px] text-muted-foreground hover:bg-muted"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      className={cn(
                        'w-full flex items-center justify-between px-2.5 py-2 text-xs rounded-md transition-colors text-left',
                        activeViewId === view.id
                          ? 'bg-primary/8 text-primary font-medium'
                          : 'hover:bg-muted text-foreground'
                      )}
                      onClick={() => handleSelectView(view.id)}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <LayoutGrid className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                        <span className="truncate">{view.name}</span>
                      </span>
                      <span className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover/view:opacity-100 transition-opacity">
                        {onRenameView && (
                          <span
                            role="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(view.id);
                              setEditName(view.name);
                            }}
                            className="rounded p-1 hover:bg-muted-foreground/10"
                          >
                            <Pencil className="h-3 w-3 text-muted-foreground" />
                          </span>
                        )}
                        {onDeleteView && (
                          <span
                            role="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(view.id);
                            }}
                            className="rounded p-1 hover:bg-destructive/10"
                          >
                            <Trash2 className="h-3 w-3 text-muted-foreground" />
                          </span>
                        )}
                      </span>
                    </button>
                  )}
                </div>
              ))}
            </>
          )}

          {/* Preset views */}
          {presetViews.length > 0 && (
            <>
              <div className="px-2.5 pt-3 pb-1">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Presets
                </span>
              </div>
              {presetViews.map((view) => (
                <button
                  key={view.id}
                  className={cn(
                    'w-full flex items-center justify-between px-2.5 py-2 text-xs rounded-md transition-colors text-left',
                    activeViewId === view.id
                      ? 'bg-primary/8 text-primary font-medium'
                      : 'hover:bg-muted text-foreground'
                  )}
                  onClick={() => handleSelectView(view.id)}
                >
                  <span className="flex items-center gap-2">
                    <Share2 className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="truncate">{view.name}</span>
                  </span>
                  {activeViewId === view.id && <Check className="h-3.5 w-3.5" />}
                </button>
              ))}
            </>
          )}

          {/* Empty state */}
          {views.length === 0 && !isCreating && (
            <div className="py-6 text-center">
              <p className="text-[11px] text-muted-foreground">No saved views yet</p>
              {onSaveView && (
                <button
                  onClick={() => setIsCreating(true)}
                  className="mt-2 text-[11px] font-medium text-primary hover:underline"
                >
                  Save current filters as a view
                </button>
              )}
            </div>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
