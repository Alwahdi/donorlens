'use client';

import { Component, ReactNode, ErrorInfo } from 'react';

interface SubFeatureBoundaryProps {
  children: ReactNode;
  featureName: string;
  silent?: boolean; // If true, show nothing on error (for truly optional features)
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface SubFeatureBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class SubFeatureBoundary extends Component<
  SubFeatureBoundaryProps,
  SubFeatureBoundaryState
> {
  constructor(props: SubFeatureBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): SubFeatureBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // Log to console in development
    console.error(`[SubFeatureBoundary] ${this.props.featureName} error:`, error);

    // Call optional error handler
    this.props.onError?.(error, errorInfo);

    // TODO: Log to Sentry if available
    // Sentry.captureException(error, { extra: { featureName: this.props.featureName } });
  }

  handleRetry = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    const { children, featureName, silent = false } = this.props;
    const { hasError } = this.state;

    if (hasError) {
      // Silent mode - render nothing
      if (silent) {
        return null;
      }

      // Inline minimal error display
      return (
        <div className="inline-flex items-center gap-2 px-2 py-1 text-xs text-muted-foreground bg-muted/50 rounded">
          <span className="text-amber-500">⚠</span>
          <span>{featureName} unavailable</span>
          <button onClick={this.handleRetry} className="text-primary hover:underline">
            Retry
          </button>
        </div>
      );
    }

    return children;
  }
}

// HOC for functional components
export function withSubFeatureBoundary<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  featureName: string,
  options?: { silent?: boolean }
) {
  const displayName = WrappedComponent.displayName || WrappedComponent.name || 'Component';

  const ComponentWithBoundary = (props: P) => (
    <SubFeatureBoundary featureName={featureName} silent={options?.silent}>
      <WrappedComponent {...props} />
    </SubFeatureBoundary>
  );

  ComponentWithBoundary.displayName = `withSubFeatureBoundary(${displayName})`;
  return ComponentWithBoundary;
}

export type { SubFeatureBoundaryProps };
