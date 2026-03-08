'use client';

import { useEffect, useMemo, useState } from 'react';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@dl/ui/components/ui/tooltip';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import {
  Heart,
  Plus,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  MoreHorizontal,
  Pin,
  PinOff,
  Pause,
  Play,
  Archive,
  Trash2,
  Pencil,
} from 'lucide-react';
import type { Stream } from '@/types/stream';

interface StreamsSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'now';
  if (mins < 60) return `${mins}m`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 30) return `${days}d`;
  return `${Math.floor(days / 30)}mo`;
}

function StreamItem({
  stream,
  isActive,
  collapsed,
  onSwitch,
  onRename,
  onPin,
  onUnpin,
  onPause,
  onResume,
  onArchive,
  onDelete,
}: {
  stream: Stream;
  isActive: boolean;
  collapsed: boolean;
  onSwitch: () => void;
  onRename: () => void;
  onPin: () => void;
  onUnpin: () => void;
  onPause: () => void;
  onResume: () => void;
  onArchive: () => void;
  onDelete: () => void;
}) {
  const isPinned = stream.pinnedAt !== null;
  const isPaused = stream.status === 'paused';
  const isHome = stream.type === 'home';

  const item = (
    <button
      onClick={onSwitch}
      className={cn(
        'group relative flex w-full items-center rounded-lg text-[13px] font-medium transition-colors duration-100',
        collapsed ? 'h-9 w-9 justify-center' : 'h-8 gap-2 px-2.5',
        isActive
          ? 'bg-sidebar-accent text-sidebar-accent-foreground'
          : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
      )}
    >
      <span
        className={cn(
          'h-1.5 w-1.5 shrink-0 rounded-full',
          isPaused ? 'bg-amber-500' : 'bg-emerald-500'
        )}
      />
      {!collapsed && (
        <>
          <span className="flex-1 truncate text-left">{stream.name}</span>
          <span className="shrink-0 text-[11px] text-sidebar-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity">
            {timeAgo(stream.updatedAt)}
          </span>
          {!isHome && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <span
                  role="button"
                  tabIndex={0}
                  onClick={(e) => e.stopPropagation()}
                  className="shrink-0 rounded p-0.5 opacity-0 group-hover:opacity-100 hover:bg-sidebar-accent transition-opacity"
                >
                  <MoreHorizontal className="h-3.5 w-3.5 text-sidebar-foreground/40" />
                </span>
              </DropdownMenuTrigger>
              <DropdownMenuContent side="right" align="start" className="w-44">
                <DropdownMenuItem onClick={onRename}>
                  <Pencil className="h-3.5 w-3.5" />
                  Rename
                </DropdownMenuItem>
                {isPinned ? (
                  <DropdownMenuItem onClick={onUnpin}>
                    <PinOff className="h-3.5 w-3.5" />
                    Unpin
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={onPin}>
                    <Pin className="h-3.5 w-3.5" />
                    Pin
                  </DropdownMenuItem>
                )}
                {isPaused ? (
                  <DropdownMenuItem onClick={onResume}>
                    <Play className="h-3.5 w-3.5" />
                    Resume
                  </DropdownMenuItem>
                ) : (
                  <DropdownMenuItem onClick={onPause}>
                    <Pause className="h-3.5 w-3.5" />
                    Pause
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onClick={onArchive}>
                  <Archive className="h-3.5 w-3.5" />
                  Archive
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={onDelete}
                  className="text-destructive focus:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </>
      )}
    </button>
  );

  if (collapsed) {
    return (
      <TooltipProvider delayDuration={150}>
        <Tooltip>
          <TooltipTrigger asChild>{item}</TooltipTrigger>
          <TooltipContent side="right" className="font-medium">
            {stream.name}
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return item;
}

export function StreamsSidebar({ collapsed, onToggle }: StreamsSidebarProps) {
  const {
    streams,
    activeStreamId,
    createStream,
    switchStream,
    pinStream,
    unpinStream,
    pauseStream,
    resumeStream,
    archiveStream,
    deleteStream,
    renameStream,
  } = useStreams();

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        return;
      if (e.key === '[') {
        e.preventDefault();
        onToggle();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onToggle]);

  const { pinned, active } = useMemo(() => {
    const nonArchived = streams.filter((s) => s.status !== 'archived');
    const p = nonArchived
      .filter((s) => s.pinnedAt !== null)
      .sort((a, b) => new Date(a.pinnedAt!).getTime() - new Date(b.pinnedAt!).getTime());
    const a = nonArchived
      .filter((s) => s.pinnedAt === null)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
    return { pinned: p, active: a };
  }, [streams]);

  const handleRenameStart = (stream: Stream) => {
    setRenamingId(stream.id);
    setRenameValue(stream.name);
  };

  const handleRenameCommit = () => {
    if (renamingId && renameValue.trim()) {
      renameStream(renamingId, renameValue.trim());
    }
    setRenamingId(null);
  };

  const renderStream = (stream: Stream) => {
    if (renamingId === stream.id && !collapsed) {
      return (
        <div key={stream.id} className="px-2.5">
          <input
            autoFocus
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onBlur={handleRenameCommit}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleRenameCommit();
              if (e.key === 'Escape') setRenamingId(null);
            }}
            className="h-8 w-full rounded-lg border border-border bg-background px-2.5 text-[13px] font-medium outline-none focus:border-primary"
          />
        </div>
      );
    }

    return (
      <StreamItem
        key={stream.id}
        stream={stream}
        isActive={stream.id === activeStreamId}
        collapsed={collapsed}
        onSwitch={() => switchStream(stream.id)}
        onRename={() => handleRenameStart(stream)}
        onPin={() => pinStream(stream.id)}
        onUnpin={() => unpinStream(stream.id)}
        onPause={() => pauseStream(stream.id)}
        onResume={() => resumeStream(stream.id)}
        onArchive={() => archiveStream(stream.id)}
        onDelete={() => deleteStream(stream.id)}
      />
    );
  };

  return (
    <aside
      className={cn(
        'sidebar-glass flex h-full flex-col transition-all duration-200',
        collapsed ? 'w-[52px]' : 'w-[220px]'
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex h-12 shrink-0 items-center border-b border-border/40',
          collapsed ? 'justify-center px-0' : 'gap-2.5 px-4'
        )}
      >
        {collapsed ? (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                  <Heart className="h-3.5 w-3.5 fill-primary-foreground text-primary-foreground" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">DonorLens</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary">
              <Heart className="h-3.5 w-3.5 fill-primary-foreground text-primary-foreground" />
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">
              DonorLens
            </span>
          </>
        )}
      </div>

      {/* New Stream */}
      <div className={cn('shrink-0 py-2', collapsed ? 'px-1.5' : 'px-2.5')}>
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => createStream()}
                className={cn(
                  'flex items-center rounded-lg text-[13px] font-medium transition-colors duration-100',
                  'text-sidebar-foreground/55 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                  collapsed ? 'h-9 w-9 justify-center' : 'h-8 w-full gap-2 px-2.5'
                )}
              >
                <Plus className="h-4 w-4 shrink-0" />
                {!collapsed && <span>New Stream</span>}
              </button>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right" className="font-medium">
                New Stream
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>
      </div>

      <ScrollArea className="min-h-0 flex-1">
        <div className={cn('py-1', collapsed ? 'px-1.5' : 'px-2.5')}>
          {/* Pinned */}
          {pinned.length > 0 && (
            <div className="mb-2">
              {!collapsed && (
                <span className="mb-1 block px-2.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/30">
                  Pinned
                </span>
              )}
              <div className="space-y-0.5">{pinned.map(renderStream)}</div>
            </div>
          )}

          {/* Streams */}
          {active.length > 0 && (
            <div>
              {!collapsed && (
                <span className="mb-1 block px-2.5 text-[10px] font-semibold uppercase tracking-wider text-sidebar-foreground/30">
                  Streams
                </span>
              )}
              <div className="space-y-0.5">{active.map(renderStream)}</div>
            </div>
          )}
        </div>
      </ScrollArea>

      {/* Bottom */}
      <div className={cn('border-t border-border/40 py-2', collapsed ? 'px-1.5' : 'px-2.5')}>
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  'flex items-center rounded-lg text-[13px] font-medium transition-colors duration-100',
                  'text-sidebar-foreground/40 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                  collapsed ? 'h-9 w-9 justify-center' : 'h-8 w-full gap-2.5 px-2.5'
                )}
              >
                <Settings className="h-4 w-4 shrink-0" />
                {!collapsed && <span>Settings</span>}
              </button>
            </TooltipTrigger>
            {collapsed && (
              <TooltipContent side="right" className="font-medium">
                Settings
              </TooltipContent>
            )}
          </Tooltip>
        </TooltipProvider>

        {/* Collapse toggle */}
        <div className="mt-1">
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onToggle}
                  className={cn(
                    'flex h-8 w-full items-center rounded-lg text-sidebar-foreground/30 transition-colors duration-100 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground/60',
                    collapsed ? 'justify-center' : 'gap-2.5 px-2.5'
                  )}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <>
                      <PanelLeftClose className="h-4 w-4" />
                      <span className="text-[13px] font-medium">Collapse</span>
                      <kbd className="ml-auto rounded border border-border/40 px-1 text-[10px] font-mono leading-4 opacity-60">
                        [
                      </kbd>
                    </>
                  )}
                </button>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">
                  Expand <kbd className="ml-1 rounded border px-1 text-[10px] font-mono">[</kbd>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
    </aside>
  );
}
