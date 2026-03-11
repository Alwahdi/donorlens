'use client';

import * as React from 'react';
import { cn } from '../../lib/utils';

/**
 * Table Component - Notion-Style Full-Featured Design
 *
 * Features:
 * - Clean borders with subtle styling
 * - Compact row height
 * - Sticky header support
 * - Hover states
 * - Selection states
 */

interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  /** Density variant: compact | normal | spacious */
  density?: 'compact' | 'normal' | 'spacious';
}

const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, density = 'compact', ...props }, ref) => {
    const densityClass = {
      compact: 'density-compact',
      normal: 'density-normal',
      spacious: 'density-spacious',
    }[density];

    return (
      <div className="relative w-full overflow-auto rounded-lg border border-border">
        <table
          ref={ref}
          className={cn('w-full caption-bottom text-sm', densityClass, className)}
          {...props}
        />
      </div>
    );
  }
);
Table.displayName = 'Table';

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <thead
    ref={ref}
    className={cn('bg-muted/40 [&_tr]:border-b [&_tr]:border-border', className)}
    {...props}
  />
));
TableHeader.displayName = 'TableHeader';

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tbody ref={ref} className={cn('[&_tr:last-child]:border-0', className)} {...props} />
));
TableBody.displayName = 'TableBody';

const TableFooter = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ className, ...props }, ref) => (
  <tfoot
    ref={ref}
    className={cn(
      'border-t border-border bg-muted/40 font-medium [&>tr]:last:border-b-0',
      className
    )}
    {...props}
  />
));
TableFooter.displayName = 'TableFooter';

const TableRow = React.forwardRef<HTMLTableRowElement, React.HTMLAttributes<HTMLTableRowElement>>(
  ({ className, ...props }, ref) => (
    <tr
      ref={ref}
      className={cn(
        'border-b border-border/50 transition-colors duration-75',
        'hover:bg-muted/50',
        'data-[state=selected]:bg-primary/5 data-[state=selected]:border-primary/20',
        className
      )}
      {...props}
    />
  )
);
TableRow.displayName = 'TableRow';

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <th
    ref={ref}
    scope={props.scope ?? 'col'}
    className={cn(
      // Sizing - compact
      'h-9 px-3',
      // Typography
      'text-left align-middle text-xs font-semibold text-muted-foreground',
      // Border between columns
      'border-r border-border/30 last:border-r-0',
      // Checkbox alignment
      '[&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className
    )}
    {...props}
  />
));
TableHead.displayName = 'TableHead';

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ className, ...props }, ref) => (
  <td
    ref={ref}
    className={cn(
      // Sizing - compact
      'px-3 py-2',
      // Alignment
      'align-middle',
      // Border between columns
      'border-r border-border/20 last:border-r-0',
      // Checkbox alignment
      '[&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]',
      className
    )}
    {...props}
  />
));
TableCell.displayName = 'TableCell';

const TableCaption = React.forwardRef<
  HTMLTableCaptionElement,
  React.HTMLAttributes<HTMLTableCaptionElement>
>(({ className, ...props }, ref) => (
  <caption ref={ref} className={cn('mt-4 text-sm text-muted-foreground', className)} {...props} />
));
TableCaption.displayName = 'TableCaption';

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption };
