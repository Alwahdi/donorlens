'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { cn } from '../../../lib/utils';
import { ReactNode } from 'react';
import * as Icons from 'lucide-react';

export interface HubTab {
  key: string;
  label: string;
  iconName?: string; // Icon name (e.g., 'Heart', 'Users')
  icon?: ReactNode; // Deprecated: use iconName instead
  badge?: string | number;
  href?: string; // Optional custom href
}

interface HubTabsProps {
  tabs: HubTab[];
  activeTab: string;
  baseUrl?: string; // e.g., '/fundraising'
  className?: string;
  onChange?: (tabKey: string) => void;
}

/**
 * Tab navigation component for hub pages.
 *
 * Usage:
 * ```tsx
 * <HubTabs
 *   tabs={FUNDRAISING_TABS}
 *   activeTab={activeTab}
 *   baseUrl="/fundraising"
 * />
 * ```
 */
export function HubTabs({ tabs, activeTab, baseUrl, className, onChange }: HubTabsProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const handleTabChange = (tab: HubTab) => {
    // Custom onChange handler
    if (onChange) {
      onChange(tab.key);
      return;
    }

    // If tab has custom href, navigate directly
    if (tab.href) {
      router.push(tab.href);
      return;
    }

    // Otherwise use query param pattern
    const url = baseUrl || pathname.split('?')[0];
    const params = new URLSearchParams(searchParams.toString());

    // Default tab (first tab) - remove param for clean URL
    if (tab.key === tabs[0]?.key) {
      params.delete('tab');
    } else {
      params.set('tab', tab.key);
    }

    const queryString = params.toString();
    router.push(queryString ? `${url}?${queryString}` : url);
  };

  // Helper to render icon
  const renderIcon = (tab: HubTab) => {
    // Support iconName (preferred)
    if (tab.iconName) {
      const IconComponent = (Icons as any)[tab.iconName];
      if (IconComponent) {
        return <IconComponent className="h-4 w-4" />;
      }
    }
    // Fallback to icon prop (deprecated)
    if (tab.icon) {
      return tab.icon;
    }
    return null;
  };

  return (
    <div className={cn('border-b border-border bg-background', className)}>
      <div className="flex items-center gap-1 overflow-x-auto px-6">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          const icon = renderIcon(tab);

          return (
            <button
              key={tab.key}
              onClick={() => handleTabChange(tab)}
              className={cn(
                'relative flex items-center gap-2 whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors',
                'hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isActive ? 'text-foreground' : 'text-muted-foreground'
              )}
              aria-current={isActive ? 'page' : undefined}
              role="tab"
              aria-selected={isActive}
            >
              {icon && <span className="flex h-4 w-4 items-center justify-center">{icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'ml-1 rounded-full px-2 py-0.5 text-xs font-medium',
                    isActive ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
                  )}
                >
                  {tab.badge}
                </span>
              )}
              {isActive && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
