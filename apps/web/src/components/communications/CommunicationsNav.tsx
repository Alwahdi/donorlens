'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Mail, FileText, BarChart3, ShieldBan } from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';

const LINKS = [
  { href: '/dashboard/communications', label: 'Campaigns', icon: Mail, exact: true },
  { href: '/dashboard/communications/templates', label: 'Templates', icon: FileText, exact: false },
  { href: '/dashboard/communications/analytics', label: 'Analytics', icon: BarChart3, exact: false },
  { href: '/dashboard/communications/suppression', label: 'Suppression', icon: ShieldBan, exact: false },
] as const;

export function CommunicationsNav() {
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-1 rounded-lg border border-border/60 bg-card p-1">
      {LINKS.map(({ href, label, icon: Icon, exact }) => {
        const active = exact
          ? pathname === href
          : pathname.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            className={cn(
              'flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors',
              active
                ? 'bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground'
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </Link>
        );
      })}
    </div>
  );
}
