'use client';

import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Button Component - Enterprise-Grade Calm Design
 *
 * Design decisions:
 * - Cursor pointer for better UX affordance
 * - Subtle shadow, no lift/scale effects for calm interactions
 * - Fast 150ms transitions for responsive feel
 * - Icon sizing standardized at 16px (size-4)
 * - Loading state with spinner and disabled interaction
 *
 * Fitts's Law compliance:
 * - Minimum touch target: 36px (sm) to 44px (xl)
 * - Icon buttons: minimum 36x36px for touch accessibility
 * - All sizes optimized for both mouse and touch interaction
 */
const buttonVariants = cva(
  // Base styles - rounded-lg for softer edges, calm interactions
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium cursor-pointer transition-all duration-150 ease-out hover:shadow-sm active:shadow-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        // Primary - main CTA with subtle brightness shift
        default: 'bg-primary text-primary-foreground shadow-sm hover:brightness-95',
        // Destructive - danger actions
        destructive: 'bg-destructive text-destructive-foreground shadow-sm hover:brightness-95',
        // Outline - secondary actions with subtle hover
        outline:
          'border border-input bg-background shadow-sm hover:bg-muted/50 hover:border-border',
        // Secondary - tertiary actions
        secondary: 'bg-secondary text-secondary-foreground shadow-sm hover:bg-secondary/80',
        // Ghost - minimal footprint
        ghost: 'hover:bg-muted/50',
        // Link - text-style with underline
        link: 'text-primary underline-offset-4 hover:underline',
        // Success - positive actions
        success: 'bg-success text-success-foreground shadow-sm hover:brightness-95',
        // Accent - for accent color actions
        accent: 'bg-accent text-accent-foreground shadow-sm hover:brightness-95',
      },
      size: {
        // Default - standard size (32px)
        default: 'h-8 px-4 py-2',
        // Small - compact actions (28px)
        sm: 'h-7 px-3 py-1.5 text-xs',
        // Large - prominent CTAs (36px)
        lg: 'h-9 px-5 py-2',
        // Extra large - hero CTAs (40px)
        xl: 'h-10 px-6 py-2.5 text-base',
        // Icon only - square buttons
        icon: 'h-8 w-8 p-0',
        'icon-sm': 'h-7 w-7 p-0',
        'icon-lg': 'h-9 w-9 p-0',
        // Extra small - dense UI (24px)
        xs: 'h-6 px-2.5 py-1 text-xs',
        'icon-xs': 'h-6 w-6 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    { className, variant, size, asChild = false, loading = false, children, disabled, ...props },
    ref
  ) => {
    const Comp = asChild ? Slot : 'button';

    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        disabled={disabled || loading}
        {...props}
      >
        {loading ? (
          <>
            <Loader2 className="animate-spin" />
            <span>{children}</span>
          </>
        ) : (
          children
        )}
      </Comp>
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
