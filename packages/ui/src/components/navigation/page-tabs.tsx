'use client';

import { Tabs, Tab, Box, Badge, type TabsProps, type SxProps, type Theme } from '@mui/material';
import type { ReactNode, SyntheticEvent } from 'react';

export interface PageTab {
  id: string;
  label: string;
  icon?: ReactNode;
  badge?: number | string;
  disabled?: boolean;
  href?: string;
}

export interface PageTabsProps extends Omit<TabsProps, 'value' | 'onChange' | 'children'> {
  tabs: PageTab[];
  value: string;
  onChange: (tabId: string) => void;
  LinkComponent?: React.ElementType;
  sx?: SxProps<Theme>;
}

/**
 * Page-level tabs navigation component
 */
export function PageTabs({
  tabs,
  value,
  onChange,
  LinkComponent,
  variant = 'scrollable',
  scrollButtons = 'auto',
  sx,
  ...props
}: PageTabsProps) {
  const handleChange = (_: SyntheticEvent, newValue: string) => {
    onChange(newValue);
  };

  return (
    <Box
      sx={{
        borderBottom: 1,
        borderColor: 'divider',
        ...sx,
      }}
    >
      <Tabs
        value={value}
        onChange={handleChange}
        variant={variant}
        scrollButtons={scrollButtons}
        {...props}
      >
        {tabs.map((tab) => {
          const label =
            tab.badge !== undefined ? (
              <Badge
                badgeContent={tab.badge}
                color="primary"
                max={99}
                sx={{
                  '& .MuiBadge-badge': {
                    right: -12,
                    top: 0,
                  },
                }}
              >
                {tab.label}
              </Badge>
            ) : (
              tab.label
            );

          const tabProps: Record<string, unknown> = {
            value: tab.id,
            label,
            icon: tab.icon,
            iconPosition: 'start' as const,
            disabled: tab.disabled,
          };

          if (tab.href && LinkComponent) {
            tabProps.component = LinkComponent;
            tabProps.href = tab.href;
          }

          return <Tab key={tab.id} {...tabProps} />;
        })}
      </Tabs>
    </Box>
  );
}
