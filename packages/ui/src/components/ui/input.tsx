'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Input Component - CRM-Grade Premium Design
 *
 * Design decisions:
 * - Height of 40px (h-10) for comfortable touch targets
 * - Size variants for density control (sm: 36px, default: 40px, lg: 44px)
 * - Enhanced focus ring using primary color
 * - Smooth 200ms transitions
 * - Better placeholder contrast for accessibility
 */
const inputVariants = cva(
  // Base styles - rounded-lg for consistency with buttons
  'flex w-full rounded-lg border border-input bg-background text-foreground shadow-xs transition-all duration-200 ease-out file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
  {
    variants: {
      inputSize: {
        sm: 'h-7 px-3 py-1.5 text-sm',
        default: 'h-8 px-4 py-2 text-sm',
        lg: 'h-9 px-4 py-2 text-sm',
      },
    },
    defaultVariants: {
      inputSize: 'default',
    },
  }
);

export interface InputProps
  extends
    Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'>,
    VariantProps<typeof inputVariants> {}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, inputSize, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants({ inputSize, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Input.displayName = 'Input';

export { Input, inputVariants };
