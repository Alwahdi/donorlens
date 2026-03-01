'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Badge Component - CRM-Grade Premium Design
 *
 * Design decisions:
 * - Pill shape option for status indicators
 * - Semantic status colors: info, success, warning, error
 * - Subtle background with border for light feel
 * - Dot indicator option for minimal status display
 * - Improved contrast ratios for accessibility
 */
const badgeVariants = cva(
  // Base styles
  'inline-flex items-center gap-1.5 font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2',
  {
    variants: {
      variant: {
        // Default - primary color, solid
        default: 'bg-primary text-primary-foreground shadow-sm',
        // Secondary - subtle neutral
        secondary: 'bg-secondary text-secondary-foreground',
        // Outline - bordered, no fill
        outline: 'border border-border bg-transparent text-foreground',
        // Destructive - error/danger
        destructive: 'bg-destructive/10 text-destructive border border-destructive/20',
        // Success - positive status
        success: 'bg-success/10 text-success border border-success/20',
        // Warning - caution status
        warning: 'bg-warning/10 text-warning border border-warning/20',
        // Info - informational status
        info: 'bg-info/10 text-info border border-info/20',
      },
      size: {
        sm: 'px-2 py-0.5 text-xs rounded-md',
        default: 'px-2.5 py-1 text-xs rounded-md',
        lg: 'px-3 py-1 text-sm rounded-md',
      },
      shape: {
        default: '',
        pill: 'rounded-full',
      },
    },
    compoundVariants: [
      // Pill shape overrides
      { shape: 'pill', size: 'sm', className: 'rounded-full' },
      { shape: 'pill', size: 'default', className: 'rounded-full' },
      { shape: 'pill', size: 'lg', className: 'rounded-full' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
      shape: 'default',
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof badgeVariants> {
  /** Show a dot indicator before the content */
  dot?: boolean;
}

function Badge({ className, variant, size, shape, dot, children, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant, size, shape }), className)} {...props}>
      {dot && (
        <span
          className={cn(
            'h-1.5 w-1.5 rounded-full',
            variant === 'success' && 'bg-success',
            variant === 'warning' && 'bg-warning',
            variant === 'destructive' && 'bg-destructive',
            variant === 'info' && 'bg-info',
            variant === 'default' && 'bg-primary-foreground',
            variant === 'secondary' && 'bg-secondary-foreground',
            variant === 'outline' && 'bg-foreground'
          )}
        />
      )}
      {children}
    </div>
  );
}

export { Badge, badgeVariants };
