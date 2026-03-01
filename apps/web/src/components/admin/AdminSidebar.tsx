'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Building2,
  Users,
  ShieldCheck,
  DollarSign,
  ScrollText,
  Activity,
  Shield,
  ArrowLeft,
  CalendarDays,
  UserCircle,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { label: 'Overview', href: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Organizations', href: '/admin/organizations', icon: Building2 },
  { label: 'Users', href: '/admin/users', icon: Users },
  { label: 'Donations', href: '/admin/donations', icon: DollarSign },
  { label: 'Events', href: '/admin/events', icon: CalendarDays },
  { label: 'Contacts', href: '/admin/contacts', icon: UserCircle },
  { label: 'Updates', href: '/admin/updates', icon: ScrollText },
  { label: 'Verifications', href: '/admin/verifications', icon: ShieldCheck },
  { label: 'Revenue', href: '/admin/revenue', icon: DollarSign },
  { label: 'Audit Logs', href: '/admin/audit', icon: ScrollText },
  { label: 'System Health', href: '/admin/system', icon: Activity },
];

interface AdminSidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

export function AdminSidebar({ collapsed }: AdminSidebarProps) {
  const pathname = usePathname();

  const isActive = (href: string, exact?: boolean) => {
    if (exact) return pathname === href;
    return pathname.startsWith(href);
  };

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-border bg-card/50 backdrop-blur-sm transition-all duration-200',
        collapsed ? 'w-16' : 'w-60'
      )}
    >
      {/* Admin badge */}
      <div className={cn(
        'flex items-center gap-2 border-b border-border px-4 py-4',
        collapsed && 'justify-center px-2'
      )}>
        <Shield className="h-5 w-5 shrink-0 text-amber-500" />
        {!collapsed && (
          <span className="text-sm font-semibold text-amber-500">Super Admin</span>
        )}
      </div>

      {/* Nav items */}
      <nav className="flex-1 space-y-1 p-2">
        {navItems.map((item) => {
          const active = isActive(item.href, item.exact);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                collapsed && 'justify-center px-2',
                active
                  ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                  : 'text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
              title={collapsed ? item.label : undefined}
            >
              <item.icon className={cn('h-4 w-4 shrink-0', active && 'text-amber-500')} />
              {!collapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Back to dashboard */}
      <div className="border-t border-border p-2">
        <Link
          href="/dashboard"
          className={cn(
            'flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground',
            collapsed && 'justify-center px-2'
          )}
          title={collapsed ? 'Back to Dashboard' : undefined}
        >
          <ArrowLeft className="h-4 w-4 shrink-0" />
          {!collapsed && <span>Back to Dashboard</span>}
        </Link>
      </div>
    </aside>
  );
}
