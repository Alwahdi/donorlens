'use client';

import { useAuth } from '../../providers/AuthProvider';
import { useLogout } from '../../hooks/useAuth';
import { Button } from '@dl/ui/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { Separator } from '@dl/ui/components/ui/separator';
import { Bell, LogOut, User, Settings, Search, Moon, Sun, Check, X, Trash2 } from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { usePathname } from 'next/navigation';
import { useSocket } from '@/providers/SocketProvider';
import { useCommandPalette } from '@/components/command-palette/command-palette-provider';
import { formatDistanceToNow } from 'date-fns';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';

const PAGE_LABELS: Record<string, string> = {
  '/donix': 'Donix AI',
  '/dashboard': 'Dashboard',
  '/dashboard/donors': 'Donors',
  '/dashboard/donations': 'Donations',
  '/dashboard/donations/new': 'Record Donation',
  '/dashboard/campaigns': 'Campaigns',
  '/dashboard/donors/new': 'Add Donor',
  '/dashboard/campaigns/new': 'New Campaign',
  '/dashboard/segments': 'Smart Segments',
  '/dashboard/events': 'Events',
  '/dashboard/reports': 'Reports',
  '/dashboard/settings': 'Settings',
  '/dashboard/help': 'Help & Support',
};

function getPageTitle(pathname: string): string {
  // Exact match first
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  // Partial match
  const match = Object.keys(PAGE_LABELS)
    .filter((k) => pathname.startsWith(k + '/'))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_LABELS[match] : 'Dashboard';
}

function UserAvatar({ name }: { name?: string | null }) {
  const initials = name
    ? name
        .split('@')[0]
        .split(/[.\-_]/)
        .map((s) => s[0]?.toUpperCase() ?? '')
        .slice(0, 2)
        .join('')
    : 'U';

  return (
    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/15 text-[11px] font-semibold text-primary ring-1 ring-primary/20">
      {initials}
    </div>
  );
}

export function DashboardHeader() {
  const { user } = useAuth();
  const logout = useLogout();
  const pathname = usePathname();
  const { toggle: toggleCommandPalette } = useCommandPalette();
  const [isDark, setIsDark] = useState(false);
  const { notifications, unreadCount, markAsRead, markAllAsRead, clearNotification } = useSocket();

  useEffect(() => {
    const theme = localStorage.getItem('theme');
    setIsDark(theme === 'dark');
    if (theme === 'dark') document.documentElement.classList.add('dark');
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

  const pageTitle = getPageTitle(pathname);

  return (
    <header className="header-glass sticky top-0 z-40 flex h-12 shrink-0 items-center gap-2 px-4">
      {/* Page title */}
      <div className="flex flex-1 items-center gap-2">
        <span className="text-[13px] font-semibold tracking-tight text-foreground/80">
          {pageTitle}
        </span>
      </div>

      {/* Right side actions */}
      <div className="flex items-center gap-0.5">
        {/* Search — with ⌘K hint */}
        <button
          onClick={toggleCommandPalette}
          className="group hidden h-8 items-center gap-2 rounded-md border border-border/60 bg-muted/40 px-3 text-[12px] text-muted-foreground transition-all hover:bg-muted hover:text-foreground sm:flex"
          aria-label="Search"
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          <span>Search</span>
          <kbd className="ml-1 hidden rounded border border-border/80 bg-background px-1 font-mono text-[10px] leading-4 text-muted-foreground group-hover:text-foreground sm:inline-flex">
            ⌘K
          </kbd>
        </button>

        {/* Theme toggle */}
        <Button
          variant="ghost"
          size="icon"
          onClick={toggleTheme}
          className="h-8 w-8 text-muted-foreground hover:text-foreground"
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
        </Button>

        {/* Notifications */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
            >
              <Bell className="h-3.5 w-3.5" />
              {unreadCount > 0 && (
                <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-white ring-1 ring-background">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <div className="flex items-center justify-between px-3 py-2">
              <span className="text-sm font-semibold">Notifications</span>
              {unreadCount > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-6 text-xs text-muted-foreground"
                  onClick={markAllAsRead}
                >
                  Mark all read
                </Button>
              )}
            </div>
            <DropdownMenuSeparator />
            {notifications.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">
                No notifications yet
              </div>
            ) : (
              <ScrollArea className="h-72">
                {notifications.slice(0, 10).map((notification) => (
                  <div
                    key={notification.id}
                    className={cn(
                      "relative border-b px-3 py-2.5 hover:bg-muted/50 transition-colors",
                      !notification.read && "bg-muted/30"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">{notification.title}</p>
                        <p className="text-xs text-muted-foreground line-clamp-2">{notification.message}</p>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {!notification.read && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={() => markAsRead(notification.id)}
                          >
                            <Check className="h-3 w-3" />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-6 w-6 text-muted-foreground hover:text-destructive"
                          onClick={() => clearNotification(notification.id)}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                    {!notification.read && (
                      <span className="absolute left-1 top-1/2 -translate-y-1/2 h-1.5 w-1.5 rounded-full bg-primary" />
                    )}
                  </div>
                ))}
              </ScrollArea>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex h-8 items-center gap-2 rounded-md px-2 transition-colors hover:bg-muted">
              <UserAvatar name={user?.email} />
              <span className="hidden text-[12px] font-medium text-foreground/80 sm:inline-block">
                {user?.email?.split('@')[0] ?? 'Account'}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="flex items-center gap-2.5 p-2.5">
              <UserAvatar name={user?.email} />
              <div className="flex min-w-0 flex-col">
                <p className="truncate text-[12px] font-semibold">{user?.email}</p>
                <p className="text-[11px] text-muted-foreground">Administrator</p>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="text-[13px]">
              <User className="mr-2 h-3.5 w-3.5" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem className="text-[13px]">
              <Settings className="mr-2 h-3.5 w-3.5" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => logout.mutate()}
              className="text-[13px] text-destructive focus:text-destructive"
            >
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
