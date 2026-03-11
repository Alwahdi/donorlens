'use client';

import type { ReactNode } from 'react';
import { useState, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { CommandSidebar } from './CommandSidebar';
import { DashboardHeader } from '../dashboard/DashboardHeader';
import { TabBar } from './TabBar';
import { TabsProvider } from '@/providers/TabsProvider';
import { StreamPanelProvider } from '@/providers/StreamPanelProvider';
import { StreamOrb } from '@/components/streams/StreamOrb';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { reportError } from '@/lib/error-reporting';
import { cn } from '@/lib/utils';

const STORAGE_KEY = 'dl-sidebar-collapsed';

interface AppShellProps {
  children: ReactNode;
  verificationBanner?: ReactNode;
}

export function AppShell({ children, verificationBanner }: AppShellProps) {
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'true') setCollapsed(true);
    } catch {}
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  return (
    <StreamPanelProvider>
      <TabsProvider>
        <div className="relative flex h-screen flex-col overflow-hidden bg-background">
          {/* Skip to main content — visible on focus for keyboard users */}
          <a
            href="#main-content"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-md focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
          >
            Skip to main content
          </a>

          {/* Dot grid — fixed behind everything, doesn't scroll */}
          <div className="dot-grid-bg" aria-hidden="true" />

          {/* Header — glass layer above dot grid */}
          <div className="relative z-30">
            <DashboardHeader />
          </div>

          <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
            {/* Sidebar wrapper */}
            <div className="relative flex-shrink-0">
              <CommandSidebar collapsed={collapsed} onToggle={toggle} />

              {/* Edge toggle button */}
              <button
                onClick={toggle}
                aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className={cn(
                  'absolute right-0 top-1/2 z-20 flex h-6 w-6 -translate-y-1/2 translate-x-1/2',
                  'items-center justify-center rounded-full',
                  'border border-border bg-background shadow-md',
                  'text-muted-foreground transition-all duration-150',
                  'hover:border-primary/40 hover:bg-accent hover:text-primary hover:shadow-lg',
                  'dark:bg-card/80 dark:backdrop-blur-sm dark:shadow-black/50 dark:hover:shadow-primary/20'
                )}
              >
                {collapsed ? (
                  <ChevronRight className="h-3 w-3" />
                ) : (
                  <ChevronLeft className="h-3 w-3" />
                )}
              </button>
            </div>

            {/* Content area — transparent so dot grid shows through */}
            <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <TabBar />
              {/* Verification banner rendered here when org is unverified */}
              {verificationBanner}
              <main
                id="main-content"
                className="min-h-0 flex-1 overflow-y-auto bg-transparent scrollbar-thin"
              >
                <div className="mx-auto max-w-[1680px] px-5 py-5 lg:px-7">
                  <ErrorBoundary onError={reportError}>{children}</ErrorBoundary>
                </div>
              </main>
            </div>
          </div>
          {/* Stream — fixed-positioned orb + panel */}
          <StreamOrb />
        </div>
      </TabsProvider>
    </StreamPanelProvider>
  );
}
