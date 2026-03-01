'use client';

import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Tabs Component - CRM-Grade Premium Design
 *
 * Design decisions:
 * - Two variants: pills (enclosed) and underline (page-level navigation)
 * - Smooth transitions with primary color indicators
 * - Larger click targets for touch usability
 * - Clear visual hierarchy between active/inactive states
 */

const Tabs = TabsPrimitive.Root;

const tabsListVariants = cva('inline-flex items-center gap-1', {
  variants: {
    variant: {
      pills: 'rounded-lg bg-muted p-1 text-muted-foreground',
      underline: 'border-b gap-0',
    },
  },
  defaultVariants: {
    variant: 'pills',
  },
});

interface TabsListProps
  extends
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>,
    VariantProps<typeof tabsListVariants> {}

const TabsList = React.forwardRef<React.ElementRef<typeof TabsPrimitive.List>, TabsListProps>(
  ({ className, variant, ...props }, ref) => (
    <TabsPrimitive.List
      ref={ref}
      className={cn(tabsListVariants({ variant, className }))}
      data-variant={variant}
      {...props}
    />
  )
);
TabsList.displayName = TabsPrimitive.List.displayName;

const tabsTriggerVariants = cva(
  // Base styles
  'inline-flex items-center justify-center whitespace-nowrap text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        pills: cn(
          'rounded-md px-4 py-2',
          'data-[state=active]:bg-background data-[state=active]:text-foreground',
          'hover:text-foreground'
        ),
        underline: cn(
          'relative px-4 py-3 rounded-none border-b-2 border-transparent -mb-px',
          'data-[state=active]:border-primary data-[state=active]:text-foreground',
          'hover:text-foreground hover:border-border',
          'data-[state=active]:hover:border-primary'
        ),
      },
    },
    defaultVariants: {
      variant: 'pills',
    },
  }
);

interface TabsTriggerProps
  extends
    React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>,
    VariantProps<typeof tabsTriggerVariants> {}

const TabsTrigger = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Trigger>,
  TabsTriggerProps
>(({ className, variant, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(tabsTriggerVariants({ variant, className }))}
    {...props}
  />
));
TabsTrigger.displayName = TabsPrimitive.Trigger.displayName;

const TabsContent = React.forwardRef<
  React.ElementRef<typeof TabsPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn(
      'mt-4 ring-offset-background',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      // Subtle fade animation only
      'data-[state=active]:animate-in data-[state=active]:fade-in-0',
      'duration-150',
      className
    )}
    {...props}
  />
));
TabsContent.displayName = TabsPrimitive.Content.displayName;

export { Tabs, TabsList, TabsTrigger, TabsContent, tabsListVariants, tabsTriggerVariants };
