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
import { Bell, LogOut, User, Settings, Search, Moon, Sun } from 'lucide-react';
import { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { usePathname, useRouter } from 'next/navigation';
import { useSocket } from '@/providers/SocketProvider';
import { useCommandPalette } from '@/components/command-palette/command-palette-provider';
import { NotificationPanel } from '@/components/notifications/NotificationPanel';
import Avatar from 'boring-avatars';

const PAGE_LABELS: Record<string, string> = {
  '/dashboard/streams': 'Donix',
  '/dashboard': 'Dashboard',
  '/dashboard/donors': 'Donors',
  '/dashboard/donors/new': 'Add Donor',
  '/dashboard/segments': 'Smart Segments',
  '/dashboard/forms': 'Forms',
  '/dashboard/donations': 'Donations',
  '/dashboard/donations/new': 'Record Donation',
  '/dashboard/recurring': 'Recurring',
  '/dashboard/pledges': 'Pledges',
  '/dashboard/matching-gifts': 'Matching Gifts',
  '/dashboard/campaigns': 'Campaigns',
  '/dashboard/campaigns/new': 'New Campaign',
  '/dashboard/tax-receipts': 'Tax Receipts',
  '/dashboard/communications': 'Communications',
  '/dashboard/events': 'Events',
  '/dashboard/tasks': 'Tasks',
  '/dashboard/automations': 'Automations',
  '/dashboard/insights': 'Insights',
  '/dashboard/reports': 'Reports',
  '/dashboard/command-center': 'Command Center',
  '/dashboard/profile': 'Profile',
  '/dashboard/settings': 'Settings',
  '/dashboard/help': 'Help & Support',
  '/dashboard/import-export': 'Import / Export',
};

function getPageTitle(pathname: string): string {
  if (PAGE_LABELS[pathname]) return PAGE_LABELS[pathname];
  const match = Object.keys(PAGE_LABELS)
    .filter((k) => pathname.startsWith(k + '/'))
    .sort((a, b) => b.length - a.length)[0];
  return match ? PAGE_LABELS[match] : 'Dashboard';
}

const AVATAR_PALETTE = ['#059669', '#34d399', '#6366f1', '#818cf8', '#f59e0b'];

function UserAvatar({ name, size = 28 }: { name?: string | null; size?: number }) {
  const displayName = name?.split('@')[0] ?? 'User';

  return (
    <div className="relative">
      <div className="overflow-hidden rounded-full ring-1 ring-primary/20">
        <Avatar size={size} name={displayName} variant="beam" colors={AVATAR_PALETTE} />
      </div>
      {/* Online presence dot */}
      <span className="absolute -bottom-0.5 -right-0.5 flex h-2.5 w-2.5 items-center justify-center">
        <span className="absolute h-full w-full rounded-full bg-emerald-400 opacity-40 animate-ping" />
        <span className="relative h-2 w-2 rounded-full border-[1.5px] border-background bg-emerald-500" />
      </span>
    </div>
  );
}

export function DashboardHeader() {
  const { user } = useAuth();
  const logout = useLogout();
  const pathname = usePathname();
  const router = useRouter();
  const { toggle: toggleCommandPalette } = useCommandPalette();
  const [isDark, setIsDark] = useState(false);
  const { unreadCount } = useSocket();
  const [notifPanelOpen, setNotifPanelOpen] = useState(false);

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try {
      localStorage.setItem('theme', next ? 'dark' : 'light');
    } catch {}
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
        <Button
          variant="ghost"
          size="icon"
          className="relative h-8 w-8 text-muted-foreground hover:text-foreground"
          aria-label={unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'}
          onClick={() => setNotifPanelOpen(true)}
        >
          <Bell className="h-3.5 w-3.5" />
          {unreadCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute right-1 top-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-medium text-white ring-1 ring-background animate-subtle-pulse"
            >
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </Button>
        <NotificationPanel open={notifPanelOpen} onOpenChange={setNotifPanelOpen} />

        <Separator orientation="vertical" className="mx-1 h-4" />

        {/* User menu */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              aria-label="User menu"
              className="flex h-8 items-center gap-2 rounded-md px-2 transition-colors hover:bg-muted"
            >
              <UserAvatar name={user?.email} />
              <span className="hidden text-[12px] font-medium text-foreground/80 sm:inline-block">
                {user?.email?.split('@')[0] ?? 'Account'}
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <div className="flex items-center gap-2.5 p-2.5">
              <UserAvatar name={user?.email} size={32} />
              <div className="flex min-w-0 flex-col">
                <p className="truncate text-[12px] font-semibold">{user?.email}</p>
                <p className="text-[11px] text-muted-foreground">Administrator</p>
              </div>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-[13px]"
              onClick={() => router.push('/dashboard/profile')}
            >
              <User className="mr-2 h-3.5 w-3.5" />
              Profile
            </DropdownMenuItem>
            <DropdownMenuItem
              className="text-[13px]"
              onClick={() => router.push('/dashboard/settings')}
            >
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
