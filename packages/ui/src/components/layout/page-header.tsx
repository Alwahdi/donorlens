'use client';

import { type ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface PageHeaderProps {
  title: string;
  description?: string;
  backHref?: string;
  backLabel?: string;
  actions?: ReactNode;
  loading?: boolean;
  className?: string;
}

/**
 * Standard page header for all dashboard pages.
 * Provides title, description, back navigation, and action buttons.
 */
export function PageHeader({
  title,
  description,
  backHref,
  backLabel = 'Back',
  actions,
  loading = false,
  className,
}: PageHeaderProps) {
  if (loading) {
    return (
      <div className={cn('mb-6 space-y-2', className)}>
        <div className="h-8 w-48 animate-pulse rounded bg-muted" />
        <div className="h-4 w-72 animate-pulse rounded bg-muted" />
      </div>
    );
  }

  return (
    <div className={cn('mb-6 space-y-1', className)}>
      {backHref && (
        <a
          href={backHref}
          className="mb-2 -ml-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          {backLabel}
        </a>
      )}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-sm text-muted-foreground/80">{description}</p>}
        </div>

        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

interface PageHeaderSkeletonProps {
  hasActions?: boolean;
  className?: string;
}

export function PageHeaderSkeleton({ hasActions = false, className }: PageHeaderSkeletonProps) {
  return (
    <div className={cn('mb-6', className)}>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <div className="h-8 w-48 animate-pulse rounded bg-muted" />
          <div className="h-4 w-72 animate-pulse rounded bg-muted" />
        </div>

        {hasActions && (
          <div className="flex items-center gap-2">
            <div className="h-9 w-24 animate-pulse rounded bg-muted" />
            <div className="h-9 w-32 animate-pulse rounded bg-muted" />
          </div>
        )}
      </div>
    </div>
  );
}
