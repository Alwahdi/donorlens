import {
  useMutation,
  type UseMutationOptions,
  type UseMutationResult,
} from '@tanstack/react-query';
import { toast } from 'sonner';

interface ToastOptions<TData> {
  success: string | ((data: TData) => string);
  error?: string;
}

/**
 * Wraps useMutation with consistent toast notifications.
 *
 * Usage:
 *   const mutation = useMutationWithToast(
 *     { mutationFn: api.donors.create },
 *     { success: 'Donor created', error: 'Failed to create donor' }
 *   );
 */
export function useMutationWithToast<
  TData = unknown,
  TError = Error,
  TVariables = void,
  TContext = unknown,
>(
  options: UseMutationOptions<TData, TError, TVariables, TContext>,
  toastOpts: ToastOptions<TData>
): UseMutationResult<TData, TError, TVariables, TContext> {
  return useMutation({
    ...options,
    onSuccess: (...args) => {
      const msg =
        typeof toastOpts.success === 'function' ? toastOpts.success(args[0]) : toastOpts.success;
      toast.success(msg);
      options.onSuccess?.(...args);
    },
    onError: (...args) => {
      const msg =
        args[0] instanceof Error ? args[0].message : (toastOpts.error ?? 'Something went wrong');
      toast.error(msg);
      options.onError?.(...args);
    },
  });
}
