'use client';

import type { ReactNode } from 'react';
import { useState, useCallback, useEffect } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { CommandSidebar } from './CommandSidebar';
import { DashboardHeader } from '../dashboard/DashboardHeader';
import { TabBar } from './TabBar';
import { MobileBottomNav } from './MobileBottomNav';
import { TourProvider } from '@/components/tour/TourProvider';
import { TourEngine } from '@/components/tour/TourEngine';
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
  const [mobileOpen, setMobileOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored === 'true') setCollapsed(true);
    } catch {}
  }, []);

  // Close mobile sidebar on navigation
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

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
        <TourProvider>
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
            <div className="relative z-30 flex items-center">
              {/* Mobile hamburger */}
              <button
                onClick={() => setMobileOpen((p) => !p)}
                className="ml-3 flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-accent md:hidden"
                aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
              >
                {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
              <div className="flex-1">
                <DashboardHeader />
              </div>
            </div>

            <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
              {/* Mobile sidebar overlay */}
              {mobileOpen && (
                <div
                  className="fixed inset-0 z-40 bg-black/50 md:hidden"
                  onClick={() => setMobileOpen(false)}
                />
              )}

              {/* Mobile sidebar — slides in from left */}
              <div
                className={cn(
                  'fixed inset-y-0 left-0 z-50 pt-12 md:hidden',
                  'transition-transform duration-200',
                  mobileOpen ? 'translate-x-0' : '-translate-x-full'
                )}
              >
                <CommandSidebar collapsed={false} onToggle={toggle} />
              </div>

              {/* Desktop sidebar with toggle */}
              <div className="relative hidden flex-shrink-0 md:block">
                <CommandSidebar collapsed={collapsed} onToggle={toggle} />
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
                <div className="hidden md:block">
                  <TabBar />
                </div>
                {/* Verification banner rendered here when org is unverified */}
                {verificationBanner}
                <main
                  id="main-content"
                  className="min-h-0 flex-1 overflow-y-auto bg-transparent scrollbar-thin"
                >
                  <div className="mx-auto max-w-[1680px] px-4 py-4 sm:px-5 sm:py-5 lg:px-7">
                    <ErrorBoundary onError={reportError}>{children}</ErrorBoundary>
                  </div>
                </main>
              </div>
            </div>

            {/* Mobile bottom navigation */}
            <MobileBottomNav />

            {/* Enterprise tour engine with AI narrator + checklist */}
            <TourEngine />

            {/* Stream — fixed-positioned orb + panel */}
            <StreamOrb />
          </div>
        </TourProvider>
      </TabsProvider>
    </StreamPanelProvider>
  );
}
