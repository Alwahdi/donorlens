/**
 * Form Hooks
 *
 * Reusable hooks for building forms with less boilerplate.
 * Eliminates common patterns like autosave, submission handling, validation, etc.
 *
 * Available hooks:
 * - useFormPersistence: Autosave drafts to localStorage
 * - useFormSubmit: Standardized submission with toasts and error handling
 */

export {
  useFormPersistence,
  type UseFormPersistenceOptions,
  type UseFormPersistenceReturn,
} from './use-form-persistence';
export {
  useFormSubmit,
  type UseFormSubmitOptions,
  type UseFormSubmitReturn,
} from './use-form-submit';
