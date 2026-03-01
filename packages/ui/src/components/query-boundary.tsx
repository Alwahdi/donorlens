'use client';

import { QueryErrorResetBoundary } from '@tanstack/react-query';
import { Suspense, ReactNode } from 'react';
import { ErrorBoundary, FallbackProps } from 'react-error-boundary';

interface QueryBoundaryProps {
  children: ReactNode;
  featureName: string;
  priority?: 'critical' | 'high' | 'medium' | 'low';
  loadingFallback?: ReactNode;
  errorFallback?: ReactNode;
}

// Default loading skeleton
function DefaultLoadingSkeleton() {
  return (
    <div className="animate-pulse space-y-4 p-4">
      <div className="h-4 bg-muted rounded w-3/4"></div>
      <div className="h-4 bg-muted rounded w-1/2"></div>
      <div className="h-4 bg-muted rounded w-5/6"></div>
    </div>
  );
}

// Error fallback component that uses react-query's reset
function QueryErrorFallback({
  error,
  resetErrorBoundary,
  featureName,
  priority,
}: FallbackProps & { featureName: string; priority: string }) {
  // Different styling based on priority
  const isPriorityLow = priority === 'low';

  if (isPriorityLow) {
    return (
      <div className="p-2 text-sm text-muted-foreground opacity-60">
        <span>Unable to load {featureName}</span>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-destructive/50 bg-destructive/10 p-4">
      <div className="flex items-center gap-2 mb-2">
        <span className="text-destructive">⚠</span>
        <h3 className="font-medium text-destructive">{featureName} unavailable</h3>
      </div>
      <p className="text-sm text-muted-foreground mb-3">
        {error.message || 'An error occurred while loading this section.'}
      </p>
      <button
        onClick={resetErrorBoundary}
        className="px-3 py-1.5 text-sm bg-primary text-primary-foreground rounded hover:bg-primary/90"
      >
        Try Again
      </button>
    </div>
  );
}

export function QueryBoundary({
  children,
  featureName,
  priority = 'medium',
  loadingFallback,
  errorFallback,
}: QueryBoundaryProps) {
  return (
    <QueryErrorResetBoundary>
      {({ reset }) => (
        <ErrorBoundary
          onReset={reset}
          fallbackRender={(props) =>
            errorFallback || (
              <QueryErrorFallback {...props} featureName={featureName} priority={priority} />
            )
          }
        >
          <Suspense fallback={loadingFallback || <DefaultLoadingSkeleton />}>{children}</Suspense>
        </ErrorBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

export type { QueryBoundaryProps };
