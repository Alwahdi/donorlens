'use client';

import { useEffect, useCallback } from 'react';
import {
  useQuery,
  type UseQueryOptions,
  type UseQueryResult,
  type QueryKey,
} from '@tanstack/react-query';

export interface ToastContext {
  error: (message: string, options?: { duration?: number }) => void;
  warning: (message: string, options?: { duration?: number }) => void;
  info: (message: string, options?: { duration?: number }) => void;
  success: (message: string, options?: { duration?: number }) => void;
}

export interface UseQueryWithErrorOptions<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
> extends UseQueryOptions<TQueryFnData, TError, TData, TQueryKey> {
  /** Toast context for showing error messages */
  toast?: ToastContext;
  /** Custom error message to display */
  errorMessage?: string;
  /** Whether to show toast on error (default: true) */
  showErrorToast?: boolean;
  /** Custom error message formatter */
  formatError?: (error: TError) => string;
  /** Callback when error occurs */
  onError?: (error: TError) => void;
}

export type UseQueryWithErrorResult<TData, TError> = UseQueryResult<TData, TError> & {
  /** Whether there is an error to display */
  hasError: boolean;
  /** Formatted error message */
  errorMessage: string | null;
  /** Retry the query */
  retry: () => void;
};

/**
 * Extract error message from various error types
 */
function getErrorMessage(error: unknown): string {
  if (!error) return 'An unknown error occurred';

  if (typeof error === 'string') return error;

  if (error instanceof Error) {
    // Check for ApiClientError properties
    const apiError = error as Error & {
      status?: number;
      code?: string;
      isNetworkError?: boolean;
      isTimeout?: boolean;
    };

    if (apiError.isNetworkError) {
      return 'Network error. Please check your connection.';
    }

    if (apiError.isTimeout) {
      return 'Request timed out. Please try again.';
    }

    return error.message;
  }

  if (typeof error === 'object' && error !== null) {
    const errorObj = error as Record<string, unknown>;
    if (typeof errorObj.message === 'string') {
      return errorObj.message;
    }
  }

  return 'An unknown error occurred';
}

/**
 * Enhanced useQuery hook that automatically handles errors
 * Shows toast notifications on error and provides formatted error info
 */
export function useQueryWithError<
  TQueryFnData = unknown,
  TError = Error,
  TData = TQueryFnData,
  TQueryKey extends QueryKey = QueryKey,
>({
  toast,
  errorMessage: customErrorMessage,
  showErrorToast = true,
  formatError,
  onError,
  ...options
}: UseQueryWithErrorOptions<TQueryFnData, TError, TData, TQueryKey>): UseQueryWithErrorResult<
  TData,
  TError
> {
  const query = useQuery(options);

  // Handle error
  useEffect(() => {
    if (query.error) {
      // Call custom error handler
      onError?.(query.error);

      // Show toast if enabled and toast context available
      if (showErrorToast && toast) {
        const message =
          customErrorMessage ??
          (formatError ? formatError(query.error) : getErrorMessage(query.error));
        toast.error(message);
      }
    }
  }, [query.error, toast, showErrorToast, customErrorMessage, formatError, onError]);

  // Retry function
  const retry = useCallback(() => {
    query.refetch();
  }, [query]);

  // Format error message
  const formattedErrorMessage = query.error
    ? (customErrorMessage ??
      (formatError ? formatError(query.error) : getErrorMessage(query.error)))
    : null;

  return {
    ...query,
    hasError: Boolean(query.error),
    errorMessage: formattedErrorMessage,
    retry,
  };
}

/**
 * Helper to get error message from any error type
 */
export { getErrorMessage };
