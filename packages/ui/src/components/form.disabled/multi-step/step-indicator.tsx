'use client';

import * as React from 'react';
import { cva } from 'class-variance-authority';
import { Check } from 'lucide-react';
import { cn } from '../../../lib/utils';
import { Progress } from '../../ui/progress';
import type { StepIndicatorProps } from './types';
import type { FieldValues } from 'react-hook-form';

const stepVariants = cva(
  'flex items-center justify-center rounded-full transition-all duration-200',
  {
    variants: {
      state: {
        completed: 'bg-primary text-primary-foreground',
        current:
          'bg-primary text-primary-foreground ring-2 ring-primary ring-offset-2 ring-offset-background',
        upcoming: 'bg-muted text-muted-foreground border border-border',
      },
      size: {
        sm: 'h-6 w-6 text-xs',
        md: 'h-8 w-8 text-sm',
        lg: 'h-10 w-10 text-base',
      },
    },
    defaultVariants: {
      state: 'upcoming',
      size: 'md',
    },
  }
);

const dotVariants = cva('rounded-full transition-all duration-200', {
  variants: {
    state: {
      completed: 'bg-primary',
      current: 'bg-primary ring-2 ring-primary ring-offset-2 ring-offset-background',
      upcoming: 'bg-muted',
    },
    size: {
      sm: 'h-2 w-2',
      md: 'h-2.5 w-2.5',
      lg: 'h-3 w-3',
    },
  },
  defaultVariants: {
    state: 'upcoming',
    size: 'md',
  },
});

const connectorVariants = cva('transition-all duration-300', {
  variants: {
    state: {
      completed: 'bg-primary',
      upcoming: 'bg-muted',
    },
  },
  defaultVariants: {
    state: 'upcoming',
  },
});

type StepState = 'completed' | 'current' | 'upcoming';

function getStepState(index: number, currentStep: number, completedSteps: Set<number>): StepState {
  if (completedSteps.has(index)) return 'completed';
  if (index === currentStep) return 'current';
  return 'upcoming';
}

function NumberedIndicator<T extends FieldValues>({
  steps,
  currentStep,
  completedSteps,
  onStepClick,
  className,
}: StepIndicatorProps<T>) {
  const encouragement = getEncouragement(currentStep, steps.length);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center justify-between">
        {steps.map((step, index) => {
          const state = getStepState(index, currentStep, completedSteps);
          const isClickable = completedSteps.has(index) || index === currentStep;

          return (
            <React.Fragment key={step.id}>
              <div className="flex flex-col items-center">
                <button
                  type="button"
                  onClick={() => isClickable && onStepClick?.(index)}
                  disabled={!isClickable}
                  className={cn(
                    stepVariants({ state, size: 'md' }),
                    isClickable && 'cursor-pointer hover:opacity-90',
                    !isClickable && 'cursor-default'
                  )}
                  aria-label={`Step ${index + 1}: ${step.title}`}
                  aria-current={index === currentStep ? 'step' : undefined}
                >
                  {state === 'completed' ? <Check className="h-4 w-4" /> : index + 1}
                </button>
                <span
                  className={cn(
                    'mt-2 text-xs font-medium transition-colors hidden sm:block',
                    state === 'current' && 'text-primary',
                    state === 'completed' && 'text-primary',
                    state === 'upcoming' && 'text-muted-foreground'
                  )}
                >
                  {step.title}
                </span>
              </div>
              {index < steps.length - 1 && (
                <div
                  className={cn(
                    connectorVariants({
                      state: completedSteps.has(index) ? 'completed' : 'upcoming',
                    }),
                    'h-0.5 flex-1 mx-2 sm:mx-4'
                  )}
                  aria-hidden="true"
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground text-center">{encouragement}</p>
    </div>
  );
}

function DotsIndicator<T extends FieldValues>({
  steps,
  currentStep,
  completedSteps,
  onStepClick,
  className,
}: StepIndicatorProps<T>) {
  return (
    <div className={cn('flex items-center justify-center gap-2', className)}>
      {steps.map((step, index) => {
        const state = getStepState(index, currentStep, completedSteps);
        const isClickable = completedSteps.has(index) || index === currentStep;

        return (
          <button
            key={step.id}
            type="button"
            onClick={() => isClickable && onStepClick?.(index)}
            disabled={!isClickable}
            className={cn(
              dotVariants({ state, size: 'md' }),
              isClickable && 'cursor-pointer hover:opacity-80',
              !isClickable && 'cursor-default'
            )}
            aria-label={`Step ${index + 1}: ${step.title}`}
            aria-current={index === currentStep ? 'step' : undefined}
          />
        );
      })}
    </div>
  );
}

const STEP_ENCOURAGEMENTS = [
  'Let\u2019s get started!',
  'Looking good so far!',
  'You\u2019re making progress!',
  'Almost there!',
  'Final review \u2014 you\u2019re all set!',
];

function getEncouragement(currentStep: number, totalSteps: number): string {
  if (currentStep === 0) return STEP_ENCOURAGEMENTS[0];
  if (currentStep === totalSteps - 1) return STEP_ENCOURAGEMENTS[4];
  const ratio = currentStep / (totalSteps - 1);
  if (ratio < 0.4) return STEP_ENCOURAGEMENTS[1];
  if (ratio < 0.7) return STEP_ENCOURAGEMENTS[2];
  return STEP_ENCOURAGEMENTS[3];
}

function ProgressBarIndicator<T extends FieldValues>({
  steps,
  currentStep,
  className,
}: Omit<StepIndicatorProps<T>, 'completedSteps' | 'onStepClick'>) {
  const progress = ((currentStep + 1) / steps.length) * 100;
  const currentStepTitle = steps[currentStep]?.title ?? '';
  const encouragement = getEncouragement(currentStep, steps.length);

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex justify-between text-sm">
        <span className="font-medium text-primary">{currentStepTitle}</span>
        <span className="text-muted-foreground">
          Step {currentStep + 1} of {steps.length}
        </span>
      </div>
      <Progress value={progress} className="h-2" />
      <p className="text-xs text-muted-foreground text-center">{encouragement}</p>
    </div>
  );
}

export function StepIndicator<T extends FieldValues>({
  steps,
  currentStep,
  completedSteps,
  variant = 'numbered',
  onStepClick,
  className,
}: StepIndicatorProps<T>) {
  const props = {
    steps,
    currentStep,
    completedSteps,
    onStepClick,
    className,
  };

  switch (variant) {
    case 'dots':
      return <DotsIndicator {...props} />;
    case 'progress-bar':
      return <ProgressBarIndicator {...props} />;
    case 'numbered':
    default:
      return <NumberedIndicator {...props} />;
  }
}

export { stepVariants, dotVariants, connectorVariants };
