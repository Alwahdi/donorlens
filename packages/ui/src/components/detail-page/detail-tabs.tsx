'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { cn } from '../../lib/utils';

export interface DetailTab {
  /** Unique tab ID */
  id: string;

  /** Tab label */
  label: string;

  /** Optional icon */
  icon?: React.ReactNode;

  /** Tab content */
  content: React.ReactNode;

  /** Disable tab */
  disabled?: boolean;

  /** Badge (e.g., count) */
  badge?: string | number;
}

export interface DetailTabsProps {
  /** Array of tabs */
  tabs: DetailTab[];

  /** Default active tab ID */
  defaultTab?: string;

  /** Callback when tab changes */
  onTabChange?: (tabId: string) => void;

  /** Make tabs sticky on scroll */
  sticky?: boolean;

  /** Custom className */
  className?: string;

  /** Tab variant */
  variant?: 'pills' | 'underline';
}

export function DetailTabs({
  tabs,
  defaultTab,
  onTabChange,
  sticky = false,
  className,
  variant = 'pills',
}: DetailTabsProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id);

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    onTabChange?.(value);
  };

  if (tabs.length === 0) return null;

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange} className={cn('space-y-6', className)}>
      <div
        className={cn(
          sticky &&
            'sticky top-0 z-10 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 -mx-6 px-6 py-3 border-b'
        )}
      >
        <TabsList
          variant={variant}
          className={cn(
            'w-full justify-start',
            variant === 'underline' && 'bg-transparent border-b rounded-none h-auto p-0 gap-0'
          )}
        >
          {tabs.map((tab) => (
            <TabsTrigger
              key={tab.id}
              value={tab.id}
              disabled={tab.disabled}
              variant={variant}
              className={cn(
                variant === 'underline' &&
                  'rounded-none border-b-2 border-transparent data-[state=active]:border-primary data-[state=active]:bg-transparent px-4 py-3'
              )}
            >
              {tab.icon && <span className="mr-2">{tab.icon}</span>}
              {tab.label}
              {tab.badge && (
                <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs">{tab.badge}</span>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} className="mt-0">
          {tab.content}
        </TabsContent>
      ))}
    </Tabs>
  );
}
