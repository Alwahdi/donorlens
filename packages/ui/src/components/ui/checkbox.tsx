'use client';

import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

/**
 * Checkbox Component - Enterprise-Grade Calm Design
 *
 * Design decisions:
 * - Slightly larger (size-4.5 / 18px) for better visual appearance
 * - Smooth transition for checked state
 * - Primary color background when checked
 * - Clear focus ring for accessibility
 * - Border-only design, no shadow
 *
 * Fitts's Law compliance:
 * - Extended tap area via ::before pseudo-element (44px minimum)
 * - Visual checkbox remains compact while hit area is touch-friendly
 */
const Checkbox = React.forwardRef<
  React.ElementRef<typeof CheckboxPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>
>(({ className, ...props }, ref) => (
  <CheckboxPrimitive.Root
    ref={ref}
    className={cn(
      // Base visual styles
      'peer relative h-4 w-4 shrink-0 rounded-sm border border-primary/20 bg-background transition-all',
      // Focus and state styles
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:cursor-not-allowed disabled:opacity-50',
      'data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground data-[state=checked]:border-primary',
      // Fitts's Law: Extended tap area (44px) via pseudo-element
      'before:absolute before:-inset-[13px] before:content-[""]',
      className
    )}
    {...props}
  >
    <CheckboxPrimitive.Indicator className={cn('flex items-center justify-center text-current')}>
      <Check className="h-3 w-3 stroke-[2.5]" />
    </CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>
));
Checkbox.displayName = CheckboxPrimitive.Root.displayName;

export { Checkbox };
