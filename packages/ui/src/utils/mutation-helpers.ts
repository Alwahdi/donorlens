'use client';

import type { UseMutationResult } from '@tanstack/react-query';
import type { ToastContext } from '../hooks/use-query-with-error';

/**
 * Standard error messages for common error types
 */
export const ERROR_MESSAGES = {
  NETWORK: 'Network error. Please check your connection and try again.',
  TIMEOUT: 'Request timed out. Please try again.',
  UNAUTHORIZED: 'You are not authorized to perform this action.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  VALIDATION: 'Please check your input and try again.',
  SERVER: 'A server error occurred. Please try again later.',
  UNKNOWN: 'An unexpected error occurred. Please try again.',
} as const;

/**
 * Get a user-friendly error message from an error
 */
export function getErrorMessage(error: unknown, fallbackMessage?: string): string {
  if (!error) return fallbackMessage ?? ERROR_MESSAGES.UNKNOWN;

  if (typeof error === 'string') return error;

  if (error instanceof Error) {
    const apiError = error as Error & {
      status?: number;
      code?: string;
      isNetworkError?: boolean;
      isTimeout?: boolean;
      isAuthError?: boolean;
      isForbidden?: boolean;
      isNotFound?: boolean;
      isValidationError?: boolean;
      isServerError?: boolean;
    };

    if (apiError.isNetworkError) return ERROR_MESSAGES.NETWORK;
    if (apiError.isTimeout) return ERROR_MESSAGES.TIMEOUT;
    if (apiError.isAuthError) return ERROR_MESSAGES.UNAUTHORIZED;
    if (apiError.isForbidden) return ERROR_MESSAGES.FORBIDDEN;
    if (apiError.isNotFound) return ERROR_MESSAGES.NOT_FOUND;
    if (apiError.isValidationError) return error.message || ERROR_MESSAGES.VALIDATION;
    if (apiError.isServerError) return ERROR_MESSAGES.SERVER;

    return error.message || fallbackMessage || ERROR_MESSAGES.UNKNOWN;
  }

  if (typeof error === 'object' && error !== null) {
    const errorObj = error as Record<string, unknown>;
    if (typeof errorObj.message === 'string') {
      return errorObj.message;
    }
  }

  return fallbackMessage ?? ERROR_MESSAGES.UNKNOWN;
}

/**
 * Handle mutation error with toast notification
 */
export function handleMutationError(
  error: unknown,
  toast: ToastContext,
  fallbackMessage: string = ERROR_MESSAGES.UNKNOWN
): void {
  const message = getErrorMessage(error, fallbackMessage);
  toast.error(message);
}

/**
 * Handle mutation success with toast notification
 */
export function handleMutationSuccess(toast: ToastContext, message: string): void {
  toast.success(message);
}

/**
 * Options for mutation with error handling
 */
export interface MutationErrorHandlerOptions {
  /** Toast context */
  toast: ToastContext;
  /** Message to show on success */
  successMessage?: string;
  /** Message to show on error (fallback) */
  errorMessage?: string;
  /** Callback on success */
  onSuccess?: () => void;
  /** Callback on error */
  onError?: (error: unknown) => void;
}

/**
 * Create mutation handlers with standard error handling
 */
export function createMutationHandlers<TData>({
  toast,
  successMessage,
  errorMessage,
  onSuccess,
  onError,
}: MutationErrorHandlerOptions) {
  return {
    onSuccess: (_data: TData) => {
      if (successMessage) {
        toast.success(successMessage);
      }
      onSuccess?.();
    },
    onError: (error: unknown) => {
      handleMutationError(error, toast, errorMessage);
      onError?.(error);
    },
  };
}

/**
 * Wrap a mutation with standard error handling
 * Returns the mutation function with automatic toast notifications
 */
export function withMutationHandling<TData, TError, TVariables, TContext>(
  mutation: UseMutationResult<TData, TError, TVariables, TContext>,
  toast: ToastContext,
  options: {
    successMessage?: string;
    errorMessage?: string;
    onSuccess?: (data: TData) => void;
    onError?: (error: TError) => void;
  } = {}
): (variables: TVariables) => Promise<TData | undefined> {
  return async (variables: TVariables) => {
    try {
      const result = await mutation.mutateAsync(variables);
      if (options.successMessage) {
        toast.success(options.successMessage);
      }
      options.onSuccess?.(result);
      return result;
    } catch (error) {
      handleMutationError(error, toast, options.errorMessage);
      options.onError?.(error as TError);
      return undefined;
    }
  };
}

/**
 * Type guard to check if error is an API client error
 */
export function isApiClientError(error: unknown): error is Error & {
  status: number;
  code: string;
  isNetworkError: boolean;
  isTimeout: boolean;
  isAuthError: boolean;
  isForbidden: boolean;
  isNotFound: boolean;
  isValidationError: boolean;
  isServerError: boolean;
} {
  return (
    error instanceof Error &&
    'status' in error &&
    typeof (error as Record<string, unknown>).status === 'number'
  );
}
