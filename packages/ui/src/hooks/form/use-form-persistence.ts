/**
 * useFormPersistence Hook
 *
 * Automatically saves form data to localStorage and restores on mount.
 * Prevents data loss if user accidentally closes the tab or navigates away.
 *
 * Features:
 * - Debounced autosave (500ms delay)
 * - Restore draft on mount
 * - Clear draft after successful submit
 * - Optional confirmation before restoring
 * - Exclude sensitive fields from storage
 *
 * Usage:
 * ```tsx
 * const { isDraftAvailable, restoreDraft, clearDraft } = useFormPersistence({
 *   formId: 'campaign-form',
 *   watch: form.watch,
 *   setValue: form.setValue,
 *   excludeFields: ['password', 'creditCard'],
 * });
 * ```
 */

import { useEffect, useRef, useCallback } from 'react';
import { UseFormWatch, UseFormSetValue, FieldValues, Path } from 'react-hook-form';

// =============================================================================
// Types
// =============================================================================

export interface UseFormPersistenceOptions<TFormValues extends FieldValues> {
  /**
   * Unique identifier for this form (used as localStorage key)
   * Should be unique across all forms in the app
   */
  formId: string;

  /**
   * React Hook Form's watch function
   */
  watch: UseFormWatch<TFormValues>;

  /**
   * React Hook Form's setValue function
   */
  setValue: UseFormSetValue<TFormValues>;

  /**
   * Fields to exclude from persistence (e.g., passwords, credit cards)
   */
  excludeFields?: Array<Path<TFormValues>>;

  /**
   * Debounce delay in milliseconds (default: 500ms)
   */
  debounceMs?: number;

  /**
   * Enable/disable persistence (useful for conditional saving)
   */
  enabled?: boolean;

  /**
   * Called when a draft is available on mount
   * Return true to restore, false to skip
   */
  onDraftFound?: (draft: Partial<TFormValues>) => boolean | Promise<boolean>;
}

export interface UseFormPersistenceReturn {
  /**
   * Whether a draft is available in localStorage
   */
  isDraftAvailable: boolean;

  /**
   * Manually restore draft from localStorage
   */
  restoreDraft: () => void;

  /**
   * Clear draft from localStorage
   */
  clearDraft: () => void;

  /**
   * Save current form values to localStorage
   */
  saveDraft: () => void;
}

// =============================================================================
// Hook
// =============================================================================

export function useFormPersistence<TFormValues extends FieldValues>({
  formId,
  watch,
  setValue,
  excludeFields = [],
  debounceMs = 500,
  enabled = true,
  onDraftFound,
}: UseFormPersistenceOptions<TFormValues>): UseFormPersistenceReturn {
  const storageKey = `form-draft-${formId}`;
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isDraftAvailableRef = useRef(false);

  /**
   * Save form values to localStorage
   */
  const saveDraft = useCallback(() => {
    if (!enabled || typeof window === 'undefined') return;

    try {
      const formValues = watch();

      // Filter out excluded fields
      const valuesToSave: Partial<TFormValues> = Object.keys(formValues).reduce((acc, key) => {
        if (!excludeFields.includes(key as Path<TFormValues>)) {
          acc[key as keyof TFormValues] = formValues[key];
        }
        return acc;
      }, {} as Partial<TFormValues>);

      // Save with timestamp
      const draftData = {
        values: valuesToSave,
        timestamp: Date.now(),
      };

      localStorage.setItem(storageKey, JSON.stringify(draftData));
    } catch (error) {
      console.error('Failed to save form draft:', error);
    }
  }, [formId, watch, excludeFields, enabled, storageKey]);

  /**
   * Restore form values from localStorage
   */
  const restoreDraft = useCallback(() => {
    if (typeof window === 'undefined') return;

    try {
      const stored = localStorage.getItem(storageKey);
      if (!stored) return;

      const draftData = JSON.parse(stored);
      const values = draftData.values as Partial<TFormValues>;

      // Restore each field
      Object.keys(values).forEach((key) => {
        setValue(key as Path<TFormValues>, values[key as keyof TFormValues] as any, {
          shouldValidate: false,
          shouldDirty: true,
        });
      });
    } catch (error) {
      console.error('Failed to restore form draft:', error);
    }
  }, [storageKey, setValue]);

  /**
   * Clear draft from localStorage
   */
  const clearDraft = useCallback(() => {
    if (typeof window === 'undefined') return;

    try {
      localStorage.removeItem(storageKey);
      isDraftAvailableRef.current = false;
    } catch (error) {
      console.error('Failed to clear form draft:', error);
    }
  }, [storageKey]);

  /**
   * Check if draft exists on mount
   */
  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return;

    const checkForDraft = async () => {
      try {
        const stored = localStorage.getItem(storageKey);
        if (!stored) return;

        const draftData = JSON.parse(stored);
        isDraftAvailableRef.current = true;

        // Call optional callback
        if (onDraftFound) {
          const shouldRestore = await onDraftFound(draftData.values);
          if (shouldRestore) {
            restoreDraft();
          }
        } else {
          // Auto-restore if no callback provided
          restoreDraft();
        }
      } catch (error) {
        console.error('Failed to check for form draft:', error);
      }
    };

    checkForDraft();
  }, [formId, enabled, onDraftFound, restoreDraft, storageKey]);

  /**
   * Watch form changes and save with debounce
   */
  useEffect(() => {
    if (!enabled) return;

    const subscription = watch(() => {
      // Clear existing timeout
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }

      // Save after debounce delay
      saveTimeoutRef.current = setTimeout(() => {
        saveDraft();
      }, debounceMs);
    });

    return () => {
      subscription.unsubscribe();
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [watch, saveDraft, debounceMs, enabled]);

  return {
    isDraftAvailable: isDraftAvailableRef.current,
    restoreDraft,
    clearDraft,
    saveDraft,
  };
}
