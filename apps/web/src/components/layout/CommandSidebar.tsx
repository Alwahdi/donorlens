'use client';

import { useEffect, useState } from 'react';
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
  CheckSquare,
  Zap,
  Mail,
  BarChart3,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Layers2,
  Heart,
  Import,
  Lightbulb,
  RefreshCw,
  FileText,
  Receipt,
  HandCoins,
  Building2,
  Sparkles,
} from 'lucide-react';
import { useInsightUnreadCountQuery } from '@dl/api';
import { AgentAwarenessDot } from '@/components/ui/agent-loader';
import { useIsFetching } from '@tanstack/react-query';

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const MAIN_NAV: NavItem[] = [
  { label: 'Donix AI', href: '/dashboard/donix', icon: Sparkles },
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Donors', href: '/dashboard/donors', icon: Users },
  { label: 'Donations', href: '/dashboard/donations', icon: CreditCard },
  { label: 'Campaigns', href: '/dashboard/campaigns', icon: Megaphone },
  { label: 'Segments', href: '/dashboard/segments', icon: Layers2 },
  { label: 'Tasks', href: '/dashboard/tasks', icon: CheckSquare },
  { label: 'Automations', href: '/dashboard/automations', icon: Zap },
  { label: 'Communications', href: '/dashboard/communications', icon: Mail },
  { label: 'Events', href: '/dashboard/events', icon: Calendar },
  { label: 'Recurring', href: '/dashboard/recurring', icon: RefreshCw },
  { label: 'Pledges', href: '/dashboard/pledges', icon: HandCoins },
  { label: 'Matching Gifts', href: '/dashboard/matching-gifts', icon: Building2 },
  { label: 'Forms', href: '/dashboard/forms', icon: FileText },
  { label: 'Tax Receipts', href: '/dashboard/tax-receipts', icon: Receipt },
  { label: 'Insights', href: '/dashboard/insights', icon: Lightbulb },
  { label: 'Reports', href: '/dashboard/reports', icon: BarChart3 },
];

const BOTTOM_NAV: NavItem[] = [
  { label: 'Settings', href: '/dashboard/settings', icon: Settings },
  { label: 'Import/Export', href: '/dashboard/import-export', icon: Import },
  { label: 'Help', href: '/dashboard/help', icon: HelpCircle },
];

interface CommandSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function CommandSidebar({ collapsed, onToggle }: CommandSidebarProps) {
  const pathname = usePathname();
  const { data: insightUnreadCount } = useInsightUnreadCountQuery();
  const isFetchingCount = useIsFetching();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const isFetching = mounted && isFetchingCount > 0;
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

  const isActive = (href: string) => {
    if (href === '/dashboard') return pathname === '/dashboard';
    return pathname === href || pathname.startsWith(href + '/');
  };

  const renderNavLink = (item: NavItem, key: string) => {
    const active = isActive(item.href);
    const Icon = item.icon;

    const el = (
      <Link
        href={item.href}
        className={cn(
          'group relative flex items-center rounded-lg text-[13px] font-medium transition-all duration-100',
          collapsed ? 'h-9 w-9 justify-center' : 'h-8 gap-2.5 px-2.5',
          active
            ? 'bg-sidebar-accent text-sidebar-accent-foreground'
            : 'text-sidebar-foreground/55 hover:bg-sidebar-accent/50 hover:text-sidebar-foreground'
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
        {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
        {item.label === 'Insights' && !!insightUnreadCount && insightUnreadCount > 0 && (
          <span
            className={cn(
              'inline-flex items-center justify-center rounded-full bg-violet-600 text-[10px] font-semibold tabular-nums text-white animate-subtle-pulse',
              collapsed
                ? 'absolute -right-0.5 -top-0.5 h-4 min-w-4 px-1'
                : 'ml-auto h-5 min-w-5 px-1.5'
            )}
          >
            {insightUnreadCount > 99 ? '99+' : insightUnreadCount}
          </span>
        )}
        {item.label === 'Donix AI' && !collapsed && (
          <AgentAwarenessDot active={isFetching} className="ml-auto" />
        )}
        {item.label === 'Donix AI' && collapsed && (
          <span className="absolute -right-0.5 -top-0.5">
            <AgentAwarenessDot active={isFetching} />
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
              {item.label}
            </TooltipContent>
          </Tooltip>
        </TooltipProvider>
      );
    }
    return <div key={key}>{el}</div>;
  };

  return (
    <aside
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
                <div
                  className="flex h-7 w-7 items-center justify-center rounded-lg"
                  style={{ background: 'linear-gradient(135deg, #059669 0%, #34d399 100%)' }}
                >
                  <Heart className="h-3.5 w-3.5 fill-white text-white" />
                </div>
              </TooltipTrigger>
              <TooltipContent side="right">DonorLens</TooltipContent>
            </Tooltip>
          </TooltipProvider>
        ) : (
          <>
            <div
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
              style={{ background: 'linear-gradient(135deg, #059669 0%, #34d399 100%)' }}
            >
              <Heart className="h-3.5 w-3.5 fill-white text-white" />
            </div>
            <span className="text-[13px] font-semibold tracking-tight text-foreground">
              DonorLens
            </span>
          </>
        )}
      </div>

      <ScrollArea className="flex-1">
        <div className={cn('py-3', collapsed ? 'px-1.5' : 'px-2.5')}>
          {/* Main Navigation */}
          {!collapsed && (
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.07em] text-sidebar-foreground/30">
              Navigate
            </p>
          )}
          <div className="space-y-0.5">
            {MAIN_NAV.map((item) => renderNavLink(item, `nav-${item.label}`))}
          </div>
        </div>
      </ScrollArea>

      {/* Bottom section */}
      <div className={cn('border-t border-border/40 py-2', collapsed ? 'px-1.5' : 'px-2.5')}>
        <div className="space-y-0.5">
          {BOTTOM_NAV.map((item) => renderNavLink(item, `bottom-${item.label}`))}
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
