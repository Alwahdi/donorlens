'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  TooltipProvider,
} from '@dl/ui/components/ui/tooltip';
import {
  LayoutDashboard,
  Users,
  CreditCard,
  Megaphone,
  Calendar,
  Mail,
  BarChart3,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Layers2,
  Heart,
  HandCoins,
  Sparkles,
  ChevronRight,
  Send,
  Terminal,
  Database,
  Target,
  FileText,
  Workflow,
  ArrowLeftRight,
  CheckSquare,
} from 'lucide-react';
import { useInsightUnreadCountQuery, Permission } from '@dl/api';
import { usePermissions } from '@/hooks/usePermissions';
import { useTranslations } from 'next-intl';

interface NavItem {
  tKey: string;
  href: string;
  icon: React.ElementType;
  tour?: string;
  permission?: Permission;
}

interface NavGroup {
  tKey: string;
  icon: React.ElementType;
  children: NavItem[];
  permission?: Permission;
}

type NavEntry = NavItem | NavGroup;

function isGroup(entry: NavEntry): entry is NavGroup {
  return 'children' in entry;
}

const MAIN_NAV: NavEntry[] = [
  {
    tKey: 'donix',
    href: '/dashboard/streams',
    icon: Sparkles,
    tour: 'donix',
    permission: Permission.ANALYTICS_READ,
  },
  { tKey: 'dashboard', href: '/dashboard', icon: LayoutDashboard, tour: 'dashboard' },
  {
    tKey: 'donors',
    icon: Users,
    children: [
      { tKey: 'allDonors', href: '/dashboard/donors', icon: Users, tour: 'donors' },
      { tKey: 'segments', href: '/dashboard/segments', icon: Layers2 },
    ],
  },
  {
    tKey: 'fundraising',
    icon: HandCoins,
    children: [
      { tKey: 'donations', href: '/dashboard/donations', icon: CreditCard, tour: 'donations' },
      { tKey: 'pledges', href: '/dashboard/pledges', icon: HandCoins },
      { tKey: 'campaigns', href: '/dashboard/campaigns', icon: Megaphone, tour: 'campaigns' },
      { tKey: 'goals', href: '/dashboard/goals', icon: Target },
    ],
  },
  {
    tKey: 'engage',
    icon: Send,
    children: [
      {
        tKey: 'communications',
        href: '/dashboard/communications',
        icon: Mail,
        tour: 'communications',
      },
      { tKey: 'events', href: '/dashboard/events', icon: Calendar },
      { tKey: 'tasks', href: '/dashboard/tasks', icon: CheckSquare },
      { tKey: 'forms', href: '/dashboard/forms', icon: FileText },
      { tKey: 'automations', href: '/dashboard/automations', icon: Workflow },
    ],
  },
  {
    tKey: 'reports',
    href: '/dashboard/reports',
    icon: BarChart3,
    tour: 'reports',
    permission: Permission.ANALYTICS_READ,
  },
  {
    tKey: 'aiAnalytics',
    href: '/dashboard/ai-analytics',
    icon: Sparkles,
    permission: Permission.ANALYTICS_READ,
  },
  {
    tKey: 'dataExplorer',
    href: '/dashboard/data-explorer',
    icon: Database,
    permission: Permission.ANALYTICS_READ,
  },
  {
    tKey: 'commandCenter',
    href: '/dashboard/command-center',
    icon: Terminal,
    permission: Permission.ANALYTICS_READ,
  },
];

const BOTTOM_NAV: NavItem[] = [
  { tKey: 'importExport', href: '/dashboard/import-export', icon: ArrowLeftRight },
  { tKey: 'settings', href: '/dashboard/settings', icon: Settings },
  { tKey: 'help', href: '/dashboard/help', icon: HelpCircle },
];

interface CommandSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function CommandSidebar({ collapsed, onToggle }: CommandSidebarProps) {
  const pathname = usePathname();
  const { data: insightUnreadCount } = useInsightUnreadCountQuery();
  const { can } = usePermissions();
  const t = useTranslations('nav');

  const filterByPermission = useCallback(
    (entries: NavEntry[]): NavEntry[] =>
      entries.reduce<NavEntry[]>((acc, entry) => {
        if (isGroup(entry)) {
          if (entry.permission && !can(entry.permission)) return acc;
          const children = entry.children.filter((c) => !c.permission || can(c.permission));
          if (children.length > 0) acc.push({ ...entry, children });
        } else {
          if (!entry.permission || can(entry.permission)) acc.push(entry);
        }
        return acc;
      }, []),
    [can]
  );

  const visibleMainNav = useMemo(() => filterByPermission(MAIN_NAV), [filterByPermission]);
  const visibleBottomNav = useMemo(
    () => BOTTOM_NAV.filter((item) => !item.permission || can(item.permission)),
    [can]
  );

  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [hydrated, setHydrated] = useState(false);

  // Restore persisted state + auto-expand active group after hydration
  useEffect(() => {
    let restored: Record<string, boolean> = {};
    try {
      restored = JSON.parse(localStorage.getItem('dl-nav-groups') ?? '{}');
    } catch {
      /* ignore */
    }

    // Auto-expand group containing active route
    for (const entry of MAIN_NAV) {
      if (
        isGroup(entry) &&
        entry.children.some((c) => pathname === c.href || pathname.startsWith(c.href + '/'))
      ) {
        restored[entry.tKey] = true;
      }
    }

    setOpenGroups(restored);
    setHydrated(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleGroup = useCallback((label: string) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [label]: !prev[label] };
      localStorage.setItem('dl-nav-groups', JSON.stringify(next));
      return next;
    });
  }, []);

  const isGroupActive = useCallback(
    (group: NavGroup) =>
      group.children.some((c) => pathname === c.href || pathname.startsWith(c.href + '/')),
    [pathname]
  );

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
        return;
      if (e.key === '[') {
        e.preventDefault();
        onToggle();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onToggle]);

  // Auto-expand group when navigating to a child route
  useEffect(() => {
    if (!hydrated) return;
    for (const entry of MAIN_NAV) {
      if (isGroup(entry) && isGroupActive(entry) && !openGroups[entry.tKey]) {
        setOpenGroups((prev) => {
          const next = { ...prev, [entry.tKey]: true };
          localStorage.setItem('dl-nav-groups', JSON.stringify(next));
          return next;
        });
      }
    }
  }, [pathname, hydrated]); // eslint-disable-line react-hooks/exhaustive-deps

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname === href || pathname.startsWith(href + '/');
  };

  const renderNavLink = (item: NavItem, key: string, indent = false) => {
    const active = isActive(item.href);
    const Icon = item.icon;

    const el = (
      <Link
        href={item.href}
        data-tour={item.tour}
        aria-current={active ? 'page' : undefined}
        className={cn(
          'group relative flex items-center rounded-lg text-[13px] font-medium transition-all duration-100',
          collapsed ? 'h-9 w-9 justify-center' : 'h-8 gap-2.5 px-2.5',
          indent && !collapsed && 'pl-8',
          active
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
        )}
      >
        <Icon
          className={cn(
            'h-4 w-4 shrink-0',
            active
              ? 'text-sidebar-foreground'
              : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
          )}
        />
        {!collapsed && <span className="flex-1 truncate">{t(item.tKey)}</span>}
        {item.tKey === 'reports' && !!insightUnreadCount && insightUnreadCount > 0 && (
          <span
            className={cn(
              'inline-flex items-center justify-center rounded-full bg-violet-600 text-[10px] font-semibold tabular-nums text-white',
              collapsed
                ? 'absolute -right-0.5 -top-0.5 h-4 min-w-4 px-1'
                : 'ml-auto h-5 min-w-5 px-1.5'
            )}
          >
            {insightUnreadCount > 99 ? '99+' : insightUnreadCount}
          </span>
        )}
      </Link>
    );

    if (collapsed) {
      return (
        <TooltipProvider key={key} delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>{el}</TooltipTrigger>
            <TooltipContent side="right" className="font-medium">
              {t(item.tKey)}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    return <div key={key}>{el}</div>;
  };

  const renderGroup = (group: NavGroup) => {
    const open = !!openGroups[group.tKey];
    const active = isGroupActive(group);
    const Icon = group.icon;

    if (collapsed) {
      // In collapsed mode, show the group icon as a popover-style tooltip with children
      return (
        <TooltipProvider key={`group-${group.tKey}`} delayDuration={150}>
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                className={cn(
                  'group relative flex h-9 w-9 items-center justify-center rounded-lg text-[13px] font-medium transition-all duration-100',
                  active
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
                )}
                onClick={() => toggleGroup(group.tKey)}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    active
                      ? 'text-sidebar-foreground'
                      : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
                  )}
                />
              </button>
            </TooltipTrigger>
            <TooltipContent side="right" className="font-medium">
              {t(group.tKey)}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }

    return (
      <div key={`group-${group.tKey}`}>
        <button
          onClick={() => toggleGroup(group.tKey)}
          aria-expanded={open}
          className={cn(
            'group flex h-8 w-full items-center gap-2.5 rounded-lg px-2.5 text-[13px] font-medium transition-all duration-100',
            active
              ? 'text-sidebar-foreground'
              : 'text-sidebar-foreground/70 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
          )}
        >
          <Icon
            className={cn(
              'h-4 w-4 shrink-0',
              active
                ? 'text-sidebar-foreground'
                : 'text-sidebar-foreground/40 group-hover:text-sidebar-foreground/70'
            )}
          />
          <span className="flex-1 truncate text-left">{t(group.tKey)}</span>
          <ChevronRight
            className={cn(
              'h-3 w-3 shrink-0 text-sidebar-foreground/30 transition-transform duration-150',
              open && 'rotate-90'
            )}
          />
        </button>
        {open && (
          <div className="mt-0.5 space-y-0.5">
            {group.children.map((child) => renderNavLink(child, `nav-${child.tKey}`, true))}
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      aria-label="Main navigation sidebar"
      className={cn(
        'sidebar-glass flex h-full flex-col transition-all duration-200',
        collapsed ? 'w-[52px]' : 'w-[220px]'
      )}
    >
      {/* Brand */}
      <div
        className={cn(
          'flex h-12 shrink-0 items-center border-b border-border/40',
          collapsed ? 'justify-center px-0' : 'gap-2.5 px-4'
        )}
      >
        {collapsed ? (
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary">
                  <Heart className="h-3.5 w-3.5 fill-primary-foreground text-primary-foreground" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">DonorLens</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <>
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-primary">
              <Heart className="h-3.5 w-3.5 fill-primary-foreground text-primary-foreground" />
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">
              DonorLens
            </span>
          </>
        )}
      </div>

      <ScrollArea className="flex-1">
        <nav
          aria-label="Application navigation"
          className={cn('py-3', collapsed ? 'px-1.5' : 'px-2.5')}
        >
          <div className="space-y-0.5">
            {visibleMainNav.map((entry) =>
              isGroup(entry) ? renderGroup(entry) : renderNavLink(entry, `nav-${entry.tKey}`)
            )}
          </div>
        </nav>
      </ScrollArea>

      {/* Bottom section */}
      <div className={cn('border-t border-border/40 py-2', collapsed ? 'px-1.5' : 'px-2.5')}>
        <div className="space-y-0.5">
          {visibleBottomNav.map((item) => renderNavLink(item, `bottom-${item.tKey}`))}
        </div>

        {/* Collapse toggle */}
        <div className="mt-1">
          <TooltipProvider delayDuration={150}>
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  onClick={onToggle}
                  className={cn(
                    'flex h-8 w-full items-center rounded-lg text-sidebar-foreground/30 transition-all duration-100 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground/60',
                    collapsed ? 'justify-center' : 'gap-2.5 px-2.5'
                  )}
                  aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <>
                      <PanelLeftClose className="h-4 w-4" />
                      <span className="text-[13px] font-medium">Collapse</span>
                      <kbd className="ml-auto rounded border border-border/40 px-1 text-[10px] font-mono leading-4 opacity-60">
                        [
                      </kbd>
                    </>
                  )}
                </button>
              </TooltipTrigger>
              {collapsed && (
                <TooltipContent side="right">
                  Expand <kbd className="ml-1 rounded border px-1 text-[10px] font-mono">[</kbd>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>
    </aside>
  );
}
