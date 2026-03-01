'use client';

import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';

/**
 * Section Component - Semantic Content Section
 *
 * Wraps content with consistent vertical spacing and optional title/description.
 * Creates visual rhythm and hierarchy in page layouts.
 *
 * Usage:
 * <Section
 *   title="Recent Activity"
 *   description="Your latest updates"
 *   action={<Button>View All</Button>}
 * >
 *   <ActivityList />
 * </Section>
 */

const sectionVariants = cva('', {
  variants: {
    spacing: {
      sm: 'py-4',
      md: 'py-6',
      lg: 'py-8',
      xl: 'py-12',
    },
    divider: {
      none: '',
      top: 'border-t pt-6',
      bottom: 'border-b pb-6',
      both: 'border-t border-b py-6',
    },
  },
  defaultVariants: {
    spacing: 'md',
    divider: 'none',
  },
});

export interface SectionProps
  extends Omit<React.HTMLAttributes<HTMLElement>, 'title'>, VariantProps<typeof sectionVariants> {
  /** Section title */
  title?: React.ReactNode;
  /** Section description */
  description?: React.ReactNode;
  /** Action element (button, link) displayed on the right */
  action?: React.ReactNode;
  /** Render as a different element */
  as?: React.ElementType;
}

const Section = React.forwardRef<HTMLElement, SectionProps>(
  (
    {
      className,
      spacing,
      divider,
      title,
      description,
      action,
      children,
      as: Component = 'section',
      ...props
    },
    ref
  ) => {
    const hasHeader = title || description || action;

    return (
      <Component
        ref={ref}
        className={cn(sectionVariants({ spacing, divider, className }))}
        {...props}
      >
        {hasHeader && (
          <div className="mb-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              {title && <h2 className="text-lg font-semibold tracking-tight">{title}</h2>}
              {description && <p className="text-sm text-muted-foreground">{description}</p>}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}
        {children}
      </Component>
    );
  }
);
Section.displayName = 'Section';

export { Section, sectionVariants };
