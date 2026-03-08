'use client';

import { useState, useRef, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import { useCurrentUser } from '@/hooks/useAuth';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@dl/ui/components/ui/tooltip';
import { PanelLeftOpen, Search, Settings } from 'lucide-react';

interface StreamsHeaderProps {
  sidebarCollapsed: boolean;
  onToggleSidebar: () => void;
}

export function StreamsHeader({ sidebarCollapsed, onToggleSidebar }: StreamsHeaderProps) {
  const { activeStream, renameStream } = useStreams();
  const { data: user } = useCurrentUser();
  const [editing, setEditing] = useState(false);
  const [editValue, setEditValue] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editing]);

  const handleDoubleClick = () => {
    if (!activeStream || activeStream.type === 'home') return;
    setEditValue(activeStream.name);
    setEditing(true);
  };

  const commitRename = () => {
    if (activeStream && editValue.trim()) {
      renameStream(activeStream.id, editValue.trim());
    }
    setEditing(false);
  };

  const initials = user?.name
    ? user.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .toUpperCase()
        .slice(0, 2)
    : '?';

  return (
    <header className="flex h-12 shrink-0 items-center border-b border-border/40 px-3">
      {/* Left: sidebar toggle when collapsed */}
      <div className="flex w-10 shrink-0 items-center">
        {sidebarCollapsed && (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onToggleSidebar}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                  aria-label="Expand sidebar"
                >
                  <PanelLeftOpen className="h-4 w-4" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom">
                Expand sidebar{' '}
                <kbd className="ml-1 rounded border px-1 text-[10px] font-mono">[</kbd>
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}
      </div>

      {/* Center: stream name */}
      <div className="flex min-w-0 flex-1 items-center justify-center">
        {editing ? (
          <input
            ref={inputRef}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={commitRename}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitRename();
              if (e.key === 'Escape') setEditing(false);
            }}
            className="h-7 w-64 max-w-full rounded-md border border-border bg-background px-2 text-center text-[13px] font-medium outline-none focus:border-primary"
          />
        ) : (
          <span
            onDoubleClick={handleDoubleClick}
            className={cn(
              'truncate text-[13px] font-medium text-foreground',
              activeStream?.type !== 'home' && 'cursor-text'
            )}
          >
            {activeStream?.name ?? 'DonorLens'}
          </span>
        )}
      </div>

      {/* Right: actions */}
      <div className="flex shrink-0 items-center gap-1">
        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="flex h-8 items-center gap-1.5 rounded-lg px-2 text-[12px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                <Search className="h-3.5 w-3.5" />
                <kbd className="hidden rounded border border-border/60 px-1 font-mono text-[10px] leading-4 sm:inline">
                  {'\u2318'}K
                </kbd>
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Search</TooltipContent>
          </Tooltip>
        </TooltipProvider>

        <div
          className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary"
          title={user?.name ?? undefined}
        >
          {initials}
        </div>

        <TooltipProvider delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground">
                <Settings className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">Settings</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </header>
  );
}
