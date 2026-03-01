/**
 * Plugin Navigation
 * Auto-generated navigation from plugins
 */

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@dl/ui/lib/utils';
import { usePlugins } from './plugin-provider';
import type { PluginNavItem } from './plugin';
import { Badge } from '@dl/ui/components/ui/badge';

export function PluginNavigation() {
  const { navigation, initialized } = usePlugins();
  const pathname = usePathname();

  if (!initialized) {
    return (
      <div className="p-4">
        <div className="h-8 bg-muted animate-pulse rounded" />
      </div>
    );
  }

  return (
    <nav className="space-y-1">
      {navigation.map((item) => (
        <NavItem key={item.path} item={item} pathname={pathname} />
      ))}
    </nav>
  );
}

interface NavItemProps {
  item: PluginNavItem;
  pathname: string;
  depth?: number;
}

function NavItem({ item, pathname, depth = 0 }: NavItemProps) {
  const isActive = pathname === item.path || pathname.startsWith(item.path + '/');
  const hasChildren = item.children && item.children.length > 0;

  return (
    <div>
      <Link
        href={item.path}
        className={cn(
          'flex items-center gap-2 px-3 py-2 text-sm font-medium rounded-lg transition-colors',
          depth > 0 && 'ml-4',
          isActive
            ? 'bg-primary text-primary-foreground'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'
        )}
      >
        {item.icon && <span className="w-4 h-4">{item.icon}</span>}
        <span className="flex-1">{item.label}</span>
        {item.badge && (
          <Badge variant={isActive ? 'secondary' : 'outline'} className="ml-auto">
            {item.badge}
          </Badge>
        )}
      </Link>

      {hasChildren && (
        <div className="mt-1 space-y-1">
          {item.children!.map((child) => (
            <NavItem key={child.path} item={child} pathname={pathname} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
}
