'use client';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTabs } from '@/providers/TabsProvider';
import { cn } from '@/lib/utils';

export function TabBar() {
  const { tabs, activeTabId, closeTab } = useTabs();
  const router = useRouter();

  if (tabs.length === 0) return null;

  return (
    <div className="flex h-9 items-end overflow-x-auto border-b border-border/60 bg-card/30 backdrop-blur-sm scrollbar-none">
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            role="tab"
            tabIndex={0}
            aria-selected={isActive}
            onClick={() => router.push(tab.href)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') router.push(tab.href);
            }}
            className={cn(
              'group relative flex h-8 shrink-0 cursor-pointer select-none items-center gap-1.5 rounded-t-md px-3 text-[12px] font-medium transition-colors',
              isActive
                ? 'border border-b-background border-border/60 bg-background text-foreground'
                : 'border border-transparent text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            )}
          >
            <span className="max-w-[120px] truncate">{tab.label}</span>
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
  );
}
