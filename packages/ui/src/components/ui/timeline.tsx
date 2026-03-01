'use client';

import * as React from 'react';
import { cn } from '../../lib/utils';

export interface TimelineItem {
  id: string;
  icon?: React.ReactNode;
  iconColor?: string;
  title: React.ReactNode;
  description?: React.ReactNode;
  timestamp?: string;
  badge?: React.ReactNode;
}

interface TimelineProps {
  items: TimelineItem[];
  loading?: boolean;
  loadingRows?: number;
  emptyState?: React.ReactNode;
  className?: string;
}

function TimelineSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-6">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="h-8 w-8 rounded-full bg-muted animate-pulse shrink-0" />
            {i < rows - 1 && <div className="w-px flex-1 bg-muted mt-2" />}
          </div>
          <div className="flex-1 pb-6">
            <div className="h-4 w-32 bg-muted animate-pulse rounded" />
            <div className="h-3 w-48 bg-muted animate-pulse rounded mt-2" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Timeline({
  items,
  loading,
  loadingRows = 4,
  emptyState,
  className,
}: TimelineProps) {
  if (loading) {
    return <TimelineSkeleton rows={loadingRows} />;
  }

  if (!items.length) {
    return (
      <div className="py-8 text-center text-sm text-muted-foreground">
        {emptyState ?? 'No activity yet'}
      </div>
    );
  }

  return (
    <div className={cn('space-y-0', className)}>
      {items.map((item, index) => (
        <div key={item.id} className="flex gap-4">
          {/* Icon & connector */}
          <div className="flex flex-col items-center">
            <div
              className={cn(
                'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-background bg-muted text-muted-foreground',
                item.iconColor
              )}
            >
              {item.icon}
            </div>
            {index < items.length - 1 && <div className="w-px flex-1 bg-border mt-1" />}
          </div>

          {/* Content */}
          <div className={cn('flex-1 min-w-0', index < items.length - 1 ? 'pb-6' : 'pb-2')}>
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm font-medium leading-snug">{item.title}</div>
              {item.badge}
            </div>
            {item.description && (
              <div className="mt-0.5 text-xs text-muted-foreground">{item.description}</div>
            )}
            {item.timestamp && (
              <div className="mt-1 text-xs text-muted-foreground/70">{item.timestamp}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
