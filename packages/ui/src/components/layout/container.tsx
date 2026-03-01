'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Container Component - Responsive Max-Width Container
 *
 * Centers content with consistent horizontal padding and max-width.
 * Essential for page layouts and content sections.
 *
 * Usage:
 * <Container size="lg">
 *   <PageContent />
 * </Container>
 */

const containerVariants = cva(
  // Base styles - centered with horizontal padding
  'mx-auto w-full px-4 sm:px-6 lg:px-8',
  {
    variants: {
      size: {
        sm: 'max-w-screen-sm', // 640px
        md: 'max-w-screen-md', // 768px
        lg: 'max-w-screen-lg', // 1024px
        xl: 'max-w-screen-xl', // 1280px
        '2xl': 'max-w-screen-2xl', // 1536px
        full: 'max-w-full', // No max-width
        prose: 'max-w-prose', // ~65ch for reading
      },
    },
    defaultVariants: {
      size: 'xl',
    },
  }
);

export interface ContainerProps
  extends React.HTMLAttributes<HTMLDivElement>, VariantProps<typeof containerVariants> {
  /** Render as a different element */
  as?: React.ElementType;
}

const Container = React.forwardRef<HTMLDivElement, ContainerProps>(
  ({ className, size, as: Component = 'div', ...props }, ref) => {
    return (
      <Component ref={ref} className={cn(containerVariants({ size, className }))} {...props} />
    );
  }
);
Container.displayName = 'Container';

export { Container, containerVariants };
