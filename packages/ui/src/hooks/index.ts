/**
 * Shared hooks exports
 */

export { useFormWithSchema } from './use-form-with-schema';
export { useDebounce } from './use-debounce';
export { useLocalStorage } from './use-local-storage';
export { usePagination } from './use-pagination';
export {
  useConfirmDialog,
  type ConfirmDialogOptions,
  type ConfirmDialogProps,
} from './use-confirm-dialog';
export {
  useQueryWithError,
  type ToastContext,
  type UseQueryWithErrorOptions,
  type UseQueryWithErrorResult,
} from './use-query-with-error';

export {
  useRealtimeQuery,
  useRealtimeSubscription,
  type UseRealtimeQueryOptions,
  type UseRealtimeQueryResult,
} from './use-realtime-query';

export { useFeatureFlag, useFeatureFlags } from './use-feature-flag';

export {
  useFormPersistence,
  useFormSubmit,
  type UseFormPersistenceOptions,
  type UseFormPersistenceReturn,
  type UseFormSubmitOptions,
  type UseFormSubmitReturn,
} from './form';
