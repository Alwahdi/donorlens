'use client';

import { useState, useRef, useEffect, useCallback, type KeyboardEvent } from 'react';
import {
  Plus,
  MoreVertical,
  MessageSquare,
  Pencil,
  Archive,
  ArchiveRestore,
  Trash2,
  ChevronDown,
  Loader2,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { useConversationListQuery, useConversationMutations, type Conversation } from '@dl/api';

interface ConversationSidebarProps {
  onSelectConversation: (id: string) => void;
  onNewConversation: () => void;
  activeConversationId?: string | null;
  className?: string;
}

export function ConversationSidebar({
  onSelectConversation,
  onNewConversation,
  activeConversationId,
  className,
}: ConversationSidebarProps) {
  const { data: conversations, isLoading } = useConversationListQuery();
  const { data: archivedConversations, isLoading: isLoadingArchived } = useConversationListQuery({
    archived: true,
  });
  const mutations = useConversationMutations();

  const [showArchived, setShowArchived] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpenId(null);
      }
    }
    if (menuOpenId) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [menuOpenId]);

  const handleStartRename = useCallback((conv: Conversation) => {
    setRenamingId(conv.id);
    setRenameValue(conv.title);
    setMenuOpenId(null);
  }, []);

  const handleSubmitRename = useCallback(() => {
    if (!renamingId || !renameValue.trim()) {
      setRenamingId(null);
      return;
    }
    mutations.rename.mutate(
      { id: renamingId, title: renameValue.trim() },
      { onSettled: () => setRenamingId(null) }
    );
  }, [renamingId, renameValue, mutations.rename]);

  const handleRenameKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitRename();
      } else if (e.key === 'Escape') {
        setRenamingId(null);
      }
    },
    [handleSubmitRename]
  );

  const handleArchive = useCallback(
    (id: string) => {
      setMenuOpenId(null);
      mutations.archive.mutate(id);
    },
    [mutations.archive]
  );

  const handleUnarchive = useCallback(
    (id: string) => {
      setMenuOpenId(null);
      mutations.unarchive.mutate(id);
    },
    [mutations.unarchive]
  );

  const handleDelete = useCallback((id: string) => {
    setMenuOpenId(null);
    setConfirmDeleteId(id);
  }, []);

  const handleConfirmDelete = useCallback(() => {
    if (!confirmDeleteId) return;
    mutations.remove.mutate(confirmDeleteId, {
      onSettled: () => setConfirmDeleteId(null),
    });
  }, [confirmDeleteId, mutations.remove]);

  const renderItem = (conv: Conversation, isArchived: boolean) => {
    const isActive = conv.id === activeConversationId;
    const isRenaming = renamingId === conv.id;
    const isMenuOpen = menuOpenId === conv.id;

    return (
      <div
        key={conv.id}
        className={cn(
          'group relative flex items-center gap-2 rounded-lg px-2.5 py-2',
          'transition-colors duration-100',
          isActive
            ? 'bg-accent text-foreground'
            : 'text-muted-foreground hover:bg-accent/50 hover:text-foreground'
        )}
      >
        <MessageSquare className="h-3.5 w-3.5 shrink-0 opacity-50" />

        {isRenaming ? (
          <input
            ref={renameInputRef}
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={handleRenameKeyDown}
            onBlur={handleSubmitRename}
            className="min-w-0 flex-1 rounded border border-primary/40 bg-background px-1.5 py-0.5 text-[12px] outline-none focus:ring-1 focus:ring-primary/20"
          />
        ) : (
          <button
            onClick={() => onSelectConversation(conv.id)}
            className="min-w-0 flex-1 text-left"
          >
            <p className="truncate text-[12px] font-medium leading-tight">{conv.title}</p>
            <p className="mt-0.5 text-[10px] opacity-60">
              {formatDistanceToNow(new Date(conv.updatedAt), { addSuffix: true })}
            </p>
          </button>
        )}

        {conv.messageCount > 0 && !isRenaming && (
          <span className="shrink-0 rounded-full bg-muted px-1.5 py-0.5 text-[9px] font-medium tabular-nums opacity-60">
            {conv.messageCount}
          </span>
        )}

        {!isRenaming && (
          <div className="relative" ref={isMenuOpen ? menuRef : undefined}>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setMenuOpenId(isMenuOpen ? null : conv.id);
              }}
              className={cn(
                'flex h-6 w-6 shrink-0 items-center justify-center rounded-md transition-colors',
                isMenuOpen
                  ? 'bg-accent text-foreground'
                  : 'text-muted-foreground/40 opacity-0 hover:bg-accent hover:text-foreground group-hover:opacity-100'
              )}
            >
              <MoreVertical className="h-3.5 w-3.5" />
            </button>

            {isMenuOpen && (
              <div className="absolute right-0 top-7 z-50 min-w-[140px] rounded-lg border border-border/60 bg-popover p-1 shadow-lg">
                {!isArchived && (
                  <button
                    onClick={() => handleStartRename(conv)}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-popover-foreground transition-colors hover:bg-accent"
                  >
                    <Pencil className="h-3 w-3" />
                    Rename
                  </button>
                )}
                {isArchived ? (
                  <button
                    onClick={() => handleUnarchive(conv.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-popover-foreground transition-colors hover:bg-accent"
                  >
                    <ArchiveRestore className="h-3 w-3" />
                    Unarchive
                  </button>
                ) : (
                  <button
                    onClick={() => handleArchive(conv.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-popover-foreground transition-colors hover:bg-accent"
                  >
                    <Archive className="h-3 w-3" />
                    Archive
                  </button>
                )}
                <button
                  onClick={() => handleDelete(conv.id)}
                  className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-[12px] text-destructive transition-colors hover:bg-destructive/10"
                >
                  <Trash2 className="h-3 w-3" />
                  Delete
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className={cn('flex h-full flex-col', className)}>
      {/* New Chat button */}
      <div className="shrink-0 p-3 pb-2">
        <button
          onClick={onNewConversation}
          className={cn(
            'flex h-9 w-full items-center justify-center gap-2 rounded-lg',
            'border border-border/60 bg-background text-[13px] font-medium',
            'transition-colors hover:bg-accent hover:text-foreground'
          )}
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      {/* Conversation list */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 scrollbar-thin min-h-0">
        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
          </div>
        ) : !conversations?.length ? (
          <div className="flex flex-col items-center justify-center py-8 text-center">
            <MessageSquare className="h-8 w-8 text-muted-foreground/20" />
            <p className="mt-2 text-[12px] text-muted-foreground/60">No conversations yet</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground/40">Start a new chat to begin</p>
          </div>
        ) : (
          <div className="space-y-0.5">{conversations.map((conv) => renderItem(conv, false))}</div>
        )}

        {/* Archived section */}
        {(archivedConversations?.length ?? 0) > 0 && (
          <div className="mt-3">
            <button
              onClick={() => setShowArchived((prev) => !prev)}
              className="flex w-full items-center gap-1.5 px-2.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/50 transition-colors hover:text-muted-foreground"
            >
              <ChevronDown
                className={cn(
                  'h-3 w-3 transition-transform duration-200',
                  !showArchived && '-rotate-90'
                )}
              />
              Archived ({archivedConversations!.length})
            </button>
            {showArchived && (
              <div className="mt-1 space-y-0.5">
                {isLoadingArchived ? (
                  <div className="flex items-center justify-center py-4">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
                  </div>
                ) : (
                  archivedConversations!.map((conv) => renderItem(conv, true))
                )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Delete confirmation dialog */}
      {confirmDeleteId && (
        <div className="shrink-0 border-t border-border/60 p-3">
          <p className="text-[11px] font-medium text-foreground">Delete conversation?</p>
          <p className="mt-0.5 text-[10px] text-muted-foreground">This action cannot be undone.</p>
          <div className="mt-2 flex gap-2">
            <button
              onClick={handleConfirmDelete}
              disabled={mutations.remove.isPending}
              className="flex-1 rounded-md bg-destructive px-2.5 py-1.5 text-[11px] font-medium text-destructive-foreground transition-colors hover:bg-destructive/90 disabled:opacity-50"
            >
              {mutations.remove.isPending ? 'Deleting...' : 'Delete'}
            </button>
            <button
              onClick={() => setConfirmDeleteId(null)}
              className="flex-1 rounded-md border border-border px-2.5 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
