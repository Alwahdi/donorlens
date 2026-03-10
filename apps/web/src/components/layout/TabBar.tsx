'use client';

import { X, Pin, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTabs } from '@/providers/TabsProvider';
import { cn } from '@/lib/utils';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@dl/ui/components/ui/tooltip';

export function TabBar() {
  const { tabs, activeTabId, closeTab, switchTab, pinCurrentPage, isCurrentPagePinned } = useTabs();
  const router = useRouter();

  return (
    <div className="flex h-9 items-end border-b border-border/60 bg-card/30 backdrop-blur-sm">
      <div
        role="tablist"
        aria-label="Open pages"
        className="flex flex-1 items-end overflow-x-auto scrollbar-none"
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              role="tab"
              tabIndex={0}
              aria-selected={isActive}
              onClick={() => switchTab(tab.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') switchTab(tab.id);
              }}
              className={cn(
                'group relative flex h-8 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-t-md px-3 text-[12px] font-medium transition-colors',
                isActive
                  ? 'border border-b-background border-border/60 bg-background text-foreground'
                  : 'border border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
              )}
            >
              <Pin className="h-2.5 w-2.5 shrink-0 text-primary/40" />
              <span className="max-w-[140px] truncate">{tab.label}</span>
              <button
                type="button"
                aria-label={'Close ' + tab.label}
                onClick={(e) => {
                  e.stopPropagation();
                  closeTab(tab.id);
                }}
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded-sm transition-colors',
                  'hover:bg-muted-foreground/20',
                  isActive
                    ? 'opacity-60 hover:opacity-100'
                    : 'opacity-0 group-hover:opacity-60 group-hover:hover:opacity-100'
                )}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center gap-0.5 px-1.5 pb-0.5">
        {/* Pin current page */}
        {!isCurrentPagePinned && (
          <TooltipProvider delayDuration={300}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={pinCurrentPage}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted/50 hover:text-muted-foreground"
                  aria-label="Pin this page"
                >
                  <Pin className="h-3 w-3" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-[11px]">
                Pin this page
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {/* New tab → Command Center */}
        <TooltipProvider delayDuration={300}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                onClick={() => router.push('/dashboard/command-center')}
                className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/40 transition-colors hover:bg-muted/50 hover:text-muted-foreground"
                aria-label="New tab"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="bottom" className="text-[11px]">
              Command Center
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      </div>
    </div>
  );
}
