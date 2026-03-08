'use client';

import { useState, useCallback, useEffect, type ReactNode } from 'react';
import { StreamsSidebar } from './StreamsSidebar';
import { StreamsHeader } from './StreamsHeader';

const STORAGE_KEY = 'dl-sidebar-collapsed';

interface StreamsShellProps {
  children: ReactNode;
}

export function StreamsShell({ children }: StreamsShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'true') setCollapsed(true);
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  return (
    <div className="relative flex h-screen flex-col overflow-hidden bg-background">
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        <StreamsSidebar collapsed={collapsed} onToggle={toggle} />
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          <StreamsHeader sidebarCollapsed={collapsed} onToggleSidebar={toggle} />
          <main className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">{children}</main>
        </div>
      </div>
    </div>
  );
}
