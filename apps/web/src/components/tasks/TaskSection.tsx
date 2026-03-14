'use client';

import { useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

interface TaskSectionProps {
  label: string;
  count: number;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  children: ReactNode;
}

export function TaskSection({
  label,
  count,
  collapsible = true,
  defaultCollapsed = false,
  children,
}: TaskSectionProps) {
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  return (
    <div className="space-y-0.5">
      <button
        type="button"
        onClick={() => collapsible && setCollapsed((c) => !c)}
        className={cn(
          'flex w-full items-center gap-1.5 rounded-md px-2 py-1.5 text-[12px] font-semibold text-muted-foreground uppercase tracking-wide',
          collapsible && 'hover:bg-muted/50 cursor-pointer',
          !collapsible && 'cursor-default'
        )}
      >
        {collapsible &&
          (collapsed ? (
            <ChevronRight className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          ))}
        {label}
        <span className="ml-1 rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground normal-case">
          {count}
        </span>
      </button>
      {!collapsed && <div className="space-y-px">{children}</div>}
    </div>
  );
}
