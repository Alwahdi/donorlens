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
  Inbox,
  Headset,
  Megaphone,
  Workflow,
  FileText,
  Settings,
  ToggleLeft,
  Banknote,
  Monitor,
  ShieldAlert,
  Mail,
  Bell,
  BarChart3,
  Trophy,
  FileDown,
  Cog,
  Gauge,
  ArrowRightLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  exact?: boolean;
}

interface NavSection {
  title?: string;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    items: [{ label: 'Overview', href: '/admin', icon: LayoutDashboard, exact: true }],
  },
  {
    title: 'Platform',
    items: [
      { label: 'Organizations', href: '/admin/organizations', icon: Building2 },
      { label: 'Users', href: '/admin/users', icon: Users },
      { label: 'Verifications', href: '/admin/verifications', icon: ShieldCheck },
      { label: 'Invitations', href: '/admin/invitations', icon: Mail },
      { label: 'Analytics', href: '/admin/analytics', icon: BarChart3 },
      { label: 'Benchmarks', href: '/admin/benchmarks', icon: Trophy },
    ],
  },
  {
    title: 'Data',
    items: [
      { label: 'Donations', href: '/admin/donations', icon: DollarSign },
      { label: 'Campaigns', href: '/admin/campaigns', icon: Megaphone },
      { label: 'Events', href: '/admin/events', icon: CalendarDays },
      { label: 'Contacts', href: '/admin/contacts', icon: UserCircle },
      { label: 'Workflows', href: '/admin/workflows', icon: Workflow },
      { label: 'Forms', href: '/admin/forms', icon: FileText },
    ],
  },
  {
    title: 'Operations',
    items: [
      { label: 'Support', href: '/admin/support', icon: Headset },
      { label: 'Finance', href: '/admin/finance', icon: Banknote },
      { label: 'Revenue', href: '/admin/revenue', icon: DollarSign },
      { label: 'Email Templates', href: '/admin/email-templates', icon: Mail },
      { label: 'Notifications', href: '/admin/notifications', icon: Bell },
      { label: 'Announcements', href: '/admin/announcements', icon: Megaphone },
      { label: 'Updates', href: '/admin/updates', icon: ScrollText },
      { label: 'Early Access', href: '/admin/early-access', icon: Inbox },
      { label: 'Reports', href: '/admin/reports', icon: FileDown },
    ],
  },
  {
    title: 'System',
    items: [
      { label: 'Audit Logs', href: '/admin/audit', icon: ScrollText },
      { label: 'System Health', href: '/admin/system', icon: Activity },
      { label: 'Monitoring', href: '/admin/monitoring', icon: Monitor },
      { label: 'Settings', href: '/admin/settings', icon: Settings },
      { label: 'Feature Flags', href: '/admin/feature-flags', icon: ToggleLeft },
      { label: 'Security', href: '/admin/security', icon: ShieldAlert },
      { label: 'Jobs', href: '/admin/jobs', icon: Cog },
      { label: 'Quotas', href: '/admin/quotas', icon: Gauge },
      { label: 'Migrations', href: '/admin/migrations', icon: ArrowRightLeft },
    ],
  },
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
      <div
        className={cn(
          'flex items-center gap-2 border-b border-border px-4 py-4',
          collapsed && 'justify-center px-2'
        )}
      >
        <Shield className="h-5 w-5 shrink-0 text-amber-500" />
        {!collapsed && <span className="text-sm font-semibold text-amber-500">Super Admin</span>}
      </div>

      {/* Nav items */}
      <nav className="flex-1 overflow-y-auto p-2 min-h-0 scrollbar-thin">
        {navSections.map((section, sIdx) => (
          <div key={sIdx} className={sIdx > 0 ? 'mt-3' : ''}>
            {section.title && !collapsed && (
              <p className="mb-1 px-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/60">
                {section.title}
              </p>
            )}
            {collapsed && sIdx > 0 && <div className="mx-2 mb-1 border-t border-border" />}
            <div className="space-y-0.5">
              {section.items.map((item) => {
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
            </div>
          </div>
        ))}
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
