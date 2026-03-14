'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Card Component - Aurora Glass Design
 *
 * Light mode: translucent white over gradient mesh — visible frosted glass
 * Dark mode: deep navy glass (unchanged)
 * Cards blur the aurora mesh behind them for a premium frosted effect
 */
const cardVariants = cva('rounded-xl text-card-foreground transition-all duration-200 ease-out', {
  variants: {
    variant: {
      default: [
        'bg-white/35 backdrop-blur-md border border-white/30',
        'shadow-[0_1px_6px_-2px_rgba(30,20,80,0.06),inset_0_1px_0_rgba(255,255,255,0.5)]',
        'dark:bg-transparent dark:border-white/[0.06] dark:backdrop-blur-sm dark:shadow-none dark:rounded-lg',
      ].join(' '),
      outlined: [
        'bg-white/25 backdrop-blur-sm border border-white/25',
        'shadow-[0_1px_3px_rgba(30,20,80,0.04),inset_0_1px_0_rgba(255,255,255,0.4)]',
        'dark:bg-transparent dark:border-white/[0.06] dark:backdrop-blur-sm dark:shadow-none dark:rounded-lg',
      ].join(' '),
      interactive: [
        'bg-white/35 backdrop-blur-md border border-white/30 cursor-pointer',
        'shadow-[0_1px_6px_-2px_rgba(30,20,80,0.06),inset_0_1px_0_rgba(255,255,255,0.5)]',
        'hover:bg-white/50 hover:shadow-[0_2px_12px_-2px_rgba(30,20,80,0.09),inset_0_1px_0_rgba(255,255,255,0.6)] hover:border-white/45',
        'dark:bg-transparent dark:border-white/[0.06] dark:backdrop-blur-sm dark:shadow-none dark:hover:bg-white/[0.04] dark:rounded-lg',
      ].join(' '),
      elevated: [
        'bg-white/45 backdrop-blur-lg border border-white/35',
        'shadow-[0_2px_12px_-2px_rgba(30,20,80,0.08),inset_0_1px_0_rgba(255,255,255,0.6)]',
        'dark:bg-white/[0.03] dark:border-white/[0.06] dark:backdrop-blur-sm dark:shadow-none dark:rounded-lg',
      ].join(' '),
      ghost: 'border-transparent shadow-none backdrop-blur-none dark:rounded-lg',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof cardVariants> {}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant, ...props }, ref) => (
    <div ref={ref} className={cn(cardVariants({ variant, className }))} {...props} />
  )
);
Card.displayName = 'Card';

const CardHeader = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex flex-col space-y-1.5 p-5', className)} {...props} />
  )
);
CardHeader.displayName = 'CardHeader';

const CardTitle = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <h3
      ref={ref}
      className={cn(
        'text-lg font-semibold leading-none tracking-tight text-card-foreground',
        className
      )}
      {...props}
    />
  )
);
CardTitle.displayName = 'CardTitle';

const CardDescription = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <p ref={ref} className={cn('text-sm text-muted-foreground', className)} {...props} />
  )
);
CardDescription.displayName = 'CardDescription';

const CardContent = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('p-5 pt-0', className)} {...props} />
  )
);
CardContent.displayName = 'CardContent';

const CardFooter = React.forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => (
    <div ref={ref} className={cn('flex items-center p-5 pt-0', className)} {...props} />
  )
);
CardFooter.displayName = 'CardFooter';

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent, cardVariants };
