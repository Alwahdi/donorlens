'use client';

import { useState, useCallback, useEffect } from 'react';
import { AdminGuard } from '@/components/admin/AdminGuard';
import { AdminSidebar } from '@/components/admin/AdminSidebar';
import { ChevronLeft, ChevronRight, Moon, Sun, LogOut } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { Separator } from '@dl/ui/components/ui/separator';
import { cn } from '@/lib/utils';
import { useCurrentUser, useLogout } from '@/hooks/useAuth';

const STORAGE_KEY = 'dl-admin-sidebar-collapsed';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const { data: user } = useCurrentUser();
  const logout = useLogout();

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'true') setCollapsed(true);
  }, []);

  useEffect(() => {
    const theme = localStorage.getItem('theme');
    setIsDark(theme === 'dark');
    if (theme === 'dark') document.documentElement.classList.add('dark');
  }, []);

  const toggle = useCallback(() => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem(STORAGE_KEY, String(next));
      return next;
    });
  }, []);

  const toggleTheme = () => {
    setIsDark(!isDark);
    if (!isDark) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  return (
    <AdminGuard>
      <div className="relative flex h-screen flex-col overflow-hidden bg-background">
        <div className="dot-grid-bg" aria-hidden="true" />

        {/* Admin header bar */}
        <div className="relative z-30 flex h-12 items-center border-b border-border bg-card/80 px-4 backdrop-blur-sm">
          <span className="text-sm font-medium text-muted-foreground">DonorLens</span>
          <span className="mx-2 text-muted-foreground/40">|</span>
          <span className="text-sm font-semibold text-amber-500">Admin Console</span>

          <div className="ml-auto flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8 text-muted-foreground hover:text-foreground"
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </Button>

            <Separator orientation="vertical" className="mx-1 h-4" />

            <div className="flex items-center gap-2">
              <span className="hidden text-[12px] text-muted-foreground sm:inline">
                {user?.email}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => logout.mutate()}
                className="h-8 gap-1.5 text-[12px] text-muted-foreground hover:text-destructive"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Log out</span>
              </Button>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex min-h-0 flex-1 overflow-hidden">
          {/* Sidebar */}
          <div className="relative flex-shrink-0">
            <AdminSidebar collapsed={collapsed} onToggle={toggle} />
            <button
              onClick={toggle}
              className={cn(
                'absolute right-0 top-1/2 z-20 flex h-6 w-6 -translate-y-1/2 translate-x-1/2',
                'items-center justify-center rounded-full',
                'border border-border bg-background shadow-md',
                'text-muted-foreground transition-all duration-150',
                'hover:border-amber-500/40 hover:bg-accent hover:text-amber-500'
              )}
            >
              {collapsed ? <ChevronRight className="h-3 w-3" /> : <ChevronLeft className="h-3 w-3" />}
            </button>
          </div>

          {/* Content */}
          <main className="min-h-0 flex-1 overflow-y-auto scrollbar-thin">
            <div className="mx-auto max-w-[1680px] px-5 py-5 lg:px-7">
              {children}
            </div>
          </main>
        </div>
      </div>
    </AdminGuard>
  );
}
