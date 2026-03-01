/**
 * useFormSubmit Hook
 *
 * Standardized form submission with error handling and toast notifications.
 * Reduces boilerplate and ensures consistent UX across all forms.
 *
 * Features:
 * - Automatic toast notifications (success/error)
 * - Error parsing and display
 * - Loading state management
 * - Optional redirect after success
 * - Optional callbacks (onSuccess, onError)
 * - Integrates with useFormPersistence (clears draft on success)
 *
 * Usage:
 * ```tsx
 * const { handleSubmit, isSubmitting } = useFormSubmit({
 *   mutationFn: createCampaign.mutateAsync,
 *   successMessage: 'Campaign created successfully',
 *   onSuccess: (data) => router.push(`/campaigns/${data.id}`),
 *   clearDraft: clearDraft, // from useFormPersistence
 * });
 * ```
 */

import { useState, useCallback } from 'react';
import { toast } from 'sonner';

// =============================================================================
// Types
// =============================================================================

export interface UseFormSubmitOptions<TFormData, TResponse = any> {
  /**
   * The mutation function to call (e.g., createCampaign.mutateAsync)
   */
  mutationFn: (data: TFormData) => Promise<TResponse>;

  /**
   * Success toast message
   */
  successMessage?: string;

  /**
   * Error toast message (default: error.message)
   */
  errorMessage?: string;

  /**
   * Called after successful submission
   */
  onSuccess?: (response: TResponse) => void | Promise<void>;

  /**
   * Called after failed submission
   */
  onError?: (error: Error) => void | Promise<void>;

  /**
   * Transform data before submission
   */
  transformData?: (data: TFormData) => TFormData | Promise<TFormData>;

  /**
   * Clear draft function from useFormPersistence
   */
  clearDraft?: () => void;

  /**
   * Validate data before submission (return error message or undefined)
   */
  validateBeforeSubmit?: (data: TFormData) => string | undefined | Promise<string | undefined>;
}

export interface UseFormSubmitReturn<TFormData> {
  /**
   * Form submission handler
   */
  handleSubmit: (data: TFormData) => Promise<void>;

  /**
   * Whether the form is currently submitting
   */
  isSubmitting: boolean;

  /**
   * Last submission error
   */
  error: Error | null;

  /**
   * Reset error state
   */
  resetError: () => void;
}

// =============================================================================
// Hook
// =============================================================================

export function useFormSubmit<TFormData, TResponse = any>({
  mutationFn,
  successMessage,
  errorMessage,
  onSuccess,
  onError,
  transformData,
  clearDraft,
  validateBeforeSubmit,
}: UseFormSubmitOptions<TFormData, TResponse>): UseFormSubmitReturn<TFormData> {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const handleSubmit = useCallback(
    async (data: TFormData) => {
      setIsSubmitting(true);
      setError(null);

      try {
        // Optional validation
        if (validateBeforeSubmit) {
          const validationError = await validateBeforeSubmit(data);
          if (validationError) {
            toast.error(validationError);
            return;
          }
        }

        // Optional data transformation
        let finalData = data;
        if (transformData) {
          finalData = await transformData(data);
        }

        // Submit
        const response = await mutationFn(finalData);

        // Success!
        if (successMessage) {
          toast.success(successMessage);
        }

        // Clear draft if persistence enabled
        if (clearDraft) {
          clearDraft();
        }

        // Call success callback
        if (onSuccess) {
          await onSuccess(response);
        }
      } catch (err) {
        const error = err instanceof Error ? err : new Error(String(err));
        setError(error);

        // Show error toast
        const message = errorMessage || error.message || 'An error occurred';
        toast.error(message);

        // Call error callback
        if (onError) {
          await onError(error);
        }
      } finally {
        setIsSubmitting(false);
      }
    },
    [
      mutationFn,
      successMessage,
      errorMessage,
      onSuccess,
      onError,
      transformData,
      clearDraft,
      validateBeforeSubmit,
    ]
  );

  const resetError = useCallback(() => {
    setError(null);
  }, []);

  return {
    handleSubmit,
    isSubmitting,
    error,
    resetError,
  };
}
