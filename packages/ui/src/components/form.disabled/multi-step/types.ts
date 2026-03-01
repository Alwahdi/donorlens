'use client';

import type { ReactNode } from 'react';
import type { UseFormReturn, FieldValues, Path } from 'react-hook-form';
import type { ZodSchema } from 'zod';

/**
 * Step indicator visual variants
 */
export type StepIndicatorVariant = 'numbered' | 'dots' | 'progress-bar';

/**
 * Configuration for a single step in the form
 */
export interface StepConfig<T extends FieldValues = FieldValues> {
  /** Unique identifier for the step */
  id: string;
  /** Display title for the step */
  title: string;
  /** Optional description shown below title */
  description?: string;
  /** Field names that belong to this step (for validation) */
  fields: Path<T>[];
  /** Optional custom validation function for this step */
  validate?: (values: T) => boolean | string | Promise<boolean | string>;
  /** Whether this step is optional (can be skipped) */
  optional?: boolean;
}

/**
 * Summary section configuration for the review step
 */
export interface SummarySection {
  /** Section title */
  title: string;
  /** Step ID this section corresponds to (for edit navigation) */
  stepId: string;
  /** Items to display in this section */
  items: SummaryItem[];
}

/**
 * Single item in a summary section
 */
export interface SummaryItem {
  /** Display label */
  label: string;
  /** Field path to get value from form */
  field: string;
  /** Custom render function for complex values */
  render?: (value: unknown) => ReactNode;
  /** Whether to hide when value is empty/null/undefined */
  hideWhenEmpty?: boolean;
}

/**
 * Context value for the multi-step form
 */
export interface MultiStepFormContextValue<T extends FieldValues = FieldValues> {
  /** Current step index (0-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps: number;
  /** Step configurations */
  steps: StepConfig<T>[];
  /** Whether on first step */
  isFirstStep: boolean;
  /** Whether on last step (before review) */
  isLastStep: boolean;
  /** Whether on review step */
  isReviewStep: boolean;
  /** Completed step indices */
  completedSteps: Set<number>;
  /** Go to a specific step (by index) */
  goToStep: (step: number) => void;
  /** Go to step by ID */
  goToStepById: (stepId: string) => void;
  /** Go to next step */
  nextStep: () => Promise<boolean>;
  /** Go to previous step */
  prevStep: () => void;
  /** Validate current step's fields */
  validateCurrentStep: () => Promise<boolean>;
  /** Whether validation is in progress */
  isValidating: boolean;
  /** Form instance from react-hook-form */
  form: UseFormReturn<T>;
  /** Step indicator variant */
  variant: StepIndicatorVariant;
  /** Get the current step config */
  currentStepConfig: StepConfig<T>;
  /** Whether form is submitting */
  isSubmitting: boolean;
}

/**
 * Props for MultiStepForm component
 */
export interface MultiStepFormProps<T extends FieldValues> {
  /** Zod schema for the full form */
  schema: ZodSchema<T>;
  /** Step configurations */
  steps: StepConfig<T>[];
  /** Default form values */
  defaultValues?: Partial<T>;
  /** Existing values for edit mode */
  values?: T;
  /** Called when form is submitted on final step */
  onSubmit: (data: T) => void | Promise<void>;
  /** Submit button label */
  submitLabel?: string;
  /** Step indicator variant */
  variant?: StepIndicatorVariant;
  /** Form content (FormStep components) */
  children: ReactNode;
  /** Additional class name for the form */
  className?: string;
  /** Whether to show step indicator */
  showIndicator?: boolean;
  /** Called when user cancels */
  onCancel?: () => void;
  /** Cancel button label */
  cancelLabel?: string;
  /** Whether to show a confirmation dialog before submitting (default: true) */
  confirmBeforeSubmit?: boolean;
  /** Title for the confirmation dialog */
  confirmTitle?: string;
  /** Description for the confirmation dialog */
  confirmDescription?: string;
  /**
   * Optional side panel rendered next to the form card (inside FormProvider).
   * Useful for live previews that need access to form context.
   * Only visible on lg+ screens.
   */
  sidePanel?: ReactNode;
}

/**
 * Props for FormStep component
 */
export interface FormStepProps {
  /** Step ID that this component renders */
  stepId: string;
  /** Content to render for this step */
  children: ReactNode;
  /** Additional class name */
  className?: string;
}

/**
 * Props for StepIndicator component
 */
export interface StepIndicatorProps<T extends FieldValues = FieldValues> {
  /** Steps configuration */
  steps: StepConfig<T>[];
  /** Current step index */
  currentStep: number;
  /** Completed step indices */
  completedSteps: Set<number>;
  /** Visual variant */
  variant?: StepIndicatorVariant;
  /** Callback when step is clicked (for navigation to completed steps) */
  onStepClick?: (stepIndex: number) => void;
  /** Additional class name */
  className?: string;
}

/**
 * Props for StepNavigation component
 */
export interface StepNavigationProps {
  /** Called when navigating to next step or submitting */
  onNext?: () => void;
  /** Called when navigating back */
  onBack?: () => void;
  /** Called when canceling */
  onCancel?: () => void;
  /** Whether this is the last step (shows submit instead of next) */
  isLastStep?: boolean;
  /** Whether this is the first step (hides back button) */
  isFirstStep?: boolean;
  /** Whether navigation is loading/validating */
  isLoading?: boolean;
  /** Next button label */
  nextLabel?: string;
  /** Back button label */
  backLabel?: string;
  /** Submit button label */
  submitLabel?: string;
  /** Cancel button label */
  cancelLabel?: string;
  /** Additional class name */
  className?: string;
  /** Whether to show a confirmation dialog before submitting (default: true) */
  confirmBeforeSubmit?: boolean;
  /** Title for the confirmation dialog */
  confirmTitle?: string;
  /** Description for the confirmation dialog */
  confirmDescription?: string;
}

/**
 * Props for FormSummary component
 */
export interface FormSummaryProps {
  /** Summary sections to display */
  sections: SummarySection[];
  /** Callback to navigate to a step for editing */
  onEdit?: (stepId: string) => void;
  /** Additional class name */
  className?: string;
  /** Custom value getter (defaults to form.getValues) */
  getValue?: (field: string) => unknown;
}
