/**
 * Multi-Step Form Components
 *
 * A complete multi-step form system with:
 * - Step indicators (numbered, dots, progress-bar)
 * - Per-step validation
 * - Clickable navigation to completed steps
 * - Review summary with edit buttons
 * - Mobile-responsive design
 */

export { MultiStepForm, useMultiStepFormContext } from './multi-step-form';
export { FormStep } from './form-step';
export { StepIndicator, stepVariants, dotVariants, connectorVariants } from './step-indicator';
export { StepNavigation } from './step-navigation';
export { FormSummary, formatValue } from './form-summary';
export { useMultiStepForm } from './use-multi-step-form';

export type {
  StepIndicatorVariant,
  StepConfig,
  SummarySection,
  SummaryItem,
  MultiStepFormContextValue,
  MultiStepFormProps,
  FormStepProps,
  StepIndicatorProps,
  StepNavigationProps,
  FormSummaryProps,
} from './types';

export type { UseMultiStepFormOptions, UseMultiStepFormReturn } from './use-multi-step-form';
