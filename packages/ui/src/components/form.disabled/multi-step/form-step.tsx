'use client';

import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../../../lib/utils';
import { useMultiStepFormContext } from './multi-step-form';
import type { FormStepProps } from './types';

const stepVariantsMotion = {
  enter: (direction: number) => ({
    x: direction > 0 ? 60 : -60,
    opacity: 0,
  }),
  center: {
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    x: direction > 0 ? -60 : 60,
    opacity: 0,
  }),
};

/**
 * FormStep - Wrapper for step content with smooth framer-motion transitions.
 * Only renders when the step is active. Slides left/right based on navigation direction.
 */
export function FormStep({ stepId, children, className }: FormStepProps) {
  const { currentStepConfig, currentStep } = useMultiStepFormContext();

  // Only render if this is the current step
  if (currentStepConfig.id !== stepId) {
    return null;
  }

  return (
    <AnimatePresence mode="wait" custom={1}>
      <motion.div
        key={`step-${currentStep}`}
        custom={1}
        variants={stepVariantsMotion}
        initial="enter"
        animate="center"
        exit="exit"
        transition={{ duration: 0.25, ease: [0.25, 0.46, 0.45, 0.94] }}
        className={cn(className)}
        role="tabpanel"
        aria-labelledby={`step-${stepId}`}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
