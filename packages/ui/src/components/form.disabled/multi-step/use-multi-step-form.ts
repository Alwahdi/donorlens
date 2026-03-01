'use client';

import { useState, useCallback, useMemo } from 'react';
import { useForm, type UseFormReturn, type FieldValues, type DefaultValues } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ZodSchema } from 'zod';
import type { StepConfig, StepIndicatorVariant } from './types';

export interface UseMultiStepFormOptions<T extends FieldValues> {
  /** Zod schema for full form validation */
  schema: ZodSchema<T>;
  /** Step configurations */
  steps: StepConfig<T>[];
  /** Default values for the form */
  defaultValues?: Partial<T>;
  /** Existing values (for edit mode) */
  values?: T;
  /** Step indicator variant */
  variant?: StepIndicatorVariant;
}

export interface UseMultiStepFormReturn<T extends FieldValues> {
  /** Current step index (0-based) */
  currentStep: number;
  /** Total number of steps */
  totalSteps: number;
  /** Steps configuration */
  steps: StepConfig<T>[];
  /** Whether on first step */
  isFirstStep: boolean;
  /** Whether on last step */
  isLastStep: boolean;
  /** Whether on review step (last step) */
  isReviewStep: boolean;
  /** Set of completed step indices */
  completedSteps: Set<number>;
  /** Go to a specific step */
  goToStep: (step: number) => void;
  /** Go to step by ID */
  goToStepById: (stepId: string) => void;
  /** Go to next step (validates first) */
  nextStep: () => Promise<boolean>;
  /** Go to previous step */
  prevStep: () => void;
  /** Validate current step fields */
  validateCurrentStep: () => Promise<boolean>;
  /** Whether currently validating */
  isValidating: boolean;
  /** React Hook Form instance */
  form: UseFormReturn<T>;
  /** Indicator variant */
  variant: StepIndicatorVariant;
  /** Current step config */
  currentStepConfig: StepConfig<T>;
  /** Whether form is submitting */
  isSubmitting: boolean;
}

export function useMultiStepForm<T extends FieldValues>({
  schema,
  steps,
  defaultValues,
  values,
  variant = 'numbered',
}: UseMultiStepFormOptions<T>): UseMultiStepFormReturn<T> {
  const [currentStep, setCurrentStep] = useState(0);
  const [completedSteps, setCompletedSteps] = useState<Set<number>>(new Set());
  const [isValidating, setIsValidating] = useState(false);

  const form = useForm<T>({
    resolver: zodResolver(schema),
    defaultValues: (values ?? defaultValues) as DefaultValues<T>,
    mode: 'onTouched',
  });

  const totalSteps = steps.length;
  const isFirstStep = currentStep === 0;
  const isLastStep = currentStep === totalSteps - 1;
  const isReviewStep = isLastStep;
  const currentStepConfig = steps[currentStep];

  const validateCurrentStep = useCallback(async (): Promise<boolean> => {
    const stepConfig = steps[currentStep];

    // If no fields to validate or on review step, return true
    if (!stepConfig.fields.length || isReviewStep) {
      return true;
    }

    setIsValidating(true);

    try {
      // Trigger validation for current step's fields
      const results = await Promise.all(stepConfig.fields.map((field) => form.trigger(field)));

      const isValid = results.every(Boolean);

      // Run custom validation if provided
      if (isValid && stepConfig.validate) {
        const customResult = await stepConfig.validate(form.getValues());
        if (typeof customResult === 'string') {
          // Set error on first field of step
          if (stepConfig.fields[0]) {
            form.setError(stepConfig.fields[0], { message: customResult });
          }
          return false;
        }
        return customResult;
      }

      return isValid;
    } finally {
      setIsValidating(false);
    }
  }, [currentStep, form, isReviewStep, steps]);

  const goToStep = useCallback(
    (step: number) => {
      // Can only go to completed steps or the next uncompleted step
      const maxAllowedStep = Math.max(...Array.from(completedSteps), -1) + 1;
      if (step >= 0 && step <= Math.min(maxAllowedStep, totalSteps - 1)) {
        setCurrentStep(step);
      }
    },
    [completedSteps, totalSteps]
  );

  const goToStepById = useCallback(
    (stepId: string) => {
      const stepIndex = steps.findIndex((s) => s.id === stepId);
      if (stepIndex !== -1) {
        goToStep(stepIndex);
      }
    },
    [steps, goToStep]
  );

  const nextStep = useCallback(async (): Promise<boolean> => {
    const isValid = await validateCurrentStep();

    if (isValid && currentStep < totalSteps - 1) {
      setCompletedSteps((prev) => new Set([...prev, currentStep]));
      setCurrentStep((prev) => prev + 1);
      return true;
    }

    return isValid;
  }, [currentStep, totalSteps, validateCurrentStep]);

  const prevStep = useCallback(() => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  }, [currentStep]);

  return useMemo(
    () => ({
      currentStep,
      totalSteps,
      steps,
      isFirstStep,
      isLastStep,
      isReviewStep,
      completedSteps,
      goToStep,
      goToStepById,
      nextStep,
      prevStep,
      validateCurrentStep,
      isValidating,
      form,
      variant,
      currentStepConfig,
      isSubmitting: form.formState.isSubmitting,
    }),
    [
      currentStep,
      totalSteps,
      steps,
      isFirstStep,
      isLastStep,
      isReviewStep,
      completedSteps,
      goToStep,
      goToStepById,
      nextStep,
      prevStep,
      validateCurrentStep,
      isValidating,
      form,
      variant,
      currentStepConfig,
    ]
  );
}
