'use client';

import { createContext, useContext, useCallback } from 'react';
import { FormProvider, type FieldValues } from 'react-hook-form';
import { cn } from '../../../lib/utils';
import { Card, CardContent } from '../../ui/card';
import { useMultiStepForm } from './use-multi-step-form';
import { StepIndicator } from './step-indicator';
import { StepNavigation } from './step-navigation';
import type { MultiStepFormProps, MultiStepFormContextValue } from './types';

// Create context with undefined default - will throw if used outside provider
const MultiStepFormContext = createContext<MultiStepFormContextValue<any> | undefined>(undefined);

/**
 * Hook to access multi-step form context
 */
export function useMultiStepFormContext<
  T extends FieldValues = FieldValues,
>(): MultiStepFormContextValue<T> {
  const context = useContext(MultiStepFormContext);
  if (!context) {
    throw new Error('useMultiStepFormContext must be used within a MultiStepForm');
  }
  return context as MultiStepFormContextValue<T>;
}

/**
 * MultiStepForm - Main wrapper component for multi-step forms
 */
export function MultiStepForm<T extends FieldValues>({
  schema,
  steps,
  defaultValues,
  values,
  onSubmit,
  submitLabel = 'Submit',
  variant = 'numbered',
  children,
  className,
  showIndicator = true,
  onCancel,
  cancelLabel = 'Cancel',
  confirmBeforeSubmit = true,
  confirmTitle,
  confirmDescription,
  sidePanel,
}: MultiStepFormProps<T>) {
  const multiStepForm = useMultiStepForm<T>({
    schema,
    steps,
    defaultValues,
    values,
    variant,
  });

  const {
    form,
    currentStep,
    totalSteps,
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
    currentStepConfig,
    isSubmitting,
  } = multiStepForm;

  const handleNext = useCallback(async () => {
    await nextStep();
  }, [nextStep]);

  const handleStepClick = useCallback(
    (stepIndex: number) => {
      goToStep(stepIndex);
    },
    [goToStep]
  );

  const handleSubmit = useCallback(
    async (data: T) => {
      try {
        await onSubmit(data);
      } catch (error) {
        // Error handling is delegated to the consumer
        throw error;
      }
    },
    [onSubmit]
  );

  // Create context value
  const contextValue: MultiStepFormContextValue<T> = {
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
    isSubmitting,
  };

  // Use dots variant on mobile by default
  const indicatorVariant = variant;

  const formCard = (
    <Card className={cn(sidePanel ? 'w-full' : 'w-full sm:max-w-2xl mx-auto', className)}>
      <CardContent className="pt-6">
        {showIndicator && (
          <div className="mb-8">
            {/* Show dots on mobile, specified variant on desktop */}
            <div className="sm:hidden">
              <StepIndicator
                steps={steps}
                currentStep={currentStep}
                completedSteps={completedSteps}
                variant="dots"
                onStepClick={handleStepClick}
              />
              <div className="mt-3 text-center">
                <span className="text-sm font-medium">{currentStepConfig.title}</span>
                {currentStepConfig.description && (
                  <p className="text-xs text-muted-foreground mt-0.5">
                    {currentStepConfig.description}
                  </p>
                )}
              </div>
            </div>
            <div className="hidden sm:block">
              <StepIndicator
                steps={steps}
                currentStep={currentStep}
                completedSteps={completedSteps}
                variant={indicatorVariant}
                onStepClick={handleStepClick}
              />
            </div>
          </div>
        )}

        <form onSubmit={form.handleSubmit(handleSubmit)} noValidate>
          {/* Step title for desktop (when not using progress-bar which shows it) */}
          {showIndicator && indicatorVariant !== 'progress-bar' && (
            <div className="hidden sm:block mb-6">
              <h2 className="text-lg font-semibold">{currentStepConfig.title}</h2>
              {currentStepConfig.description && (
                <p className="text-sm text-muted-foreground mt-1">
                  {currentStepConfig.description}
                </p>
              )}
            </div>
          )}

          {/* Form step content */}
          <div className="min-h-[200px]">{children}</div>

          {/* Navigation */}
          <StepNavigation
            onNext={handleNext}
            onBack={prevStep}
            onCancel={onCancel}
            isFirstStep={isFirstStep}
            isLastStep={isLastStep}
            isLoading={isValidating || isSubmitting}
            submitLabel={submitLabel}
            cancelLabel={cancelLabel}
            confirmBeforeSubmit={confirmBeforeSubmit}
            confirmTitle={confirmTitle}
            confirmDescription={confirmDescription}
          />
        </form>
      </CardContent>
    </Card>
  );

  return (
    <MultiStepFormContext.Provider value={contextValue}>
      <FormProvider {...form}>
        {sidePanel ? (
          <div className="flex flex-col items-start gap-8 lg:flex-row">
            <div className="w-full min-w-0 lg:max-w-2xl lg:flex-1">{formCard}</div>
            <div className="hidden w-[320px] shrink-0 lg:block">
              <div className="sticky top-20">{sidePanel}</div>
            </div>
          </div>
        ) : (
          formCard
        )}
      </FormProvider>
    </MultiStepFormContext.Provider>
  );
}
