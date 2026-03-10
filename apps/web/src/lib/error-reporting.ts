import type { ErrorInfo } from 'react';

export function reportError(error: Error, errorInfo?: ErrorInfo): void {
  if (typeof window !== 'undefined' && 'Sentry' in window) {
    const Sentry = (window as Record<string, unknown>).Sentry as
      | {
          captureException: (error: Error, context?: Record<string, unknown>) => void;
        }
      | undefined;
    Sentry?.captureException(error, {
      extra: { componentStack: errorInfo?.componentStack },
    });
  }
}
