'use client';

import { useRef, useState } from 'react';
import { cn } from '../../../lib/utils';
import { Button } from '../../ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../../ui/alert-dialog';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import type { StepNavigationProps } from './types';

/**
 * StepNavigation - Navigation buttons for multi-step forms
 */
export function StepNavigation({
  onNext,
  onBack,
  onCancel,
  isLastStep = false,
  isFirstStep = false,
  isLoading = false,
  nextLabel = 'Next',
  backLabel = 'Back',
  submitLabel = 'Submit',
  cancelLabel = 'Cancel',
  className,
  confirmBeforeSubmit = true,
  confirmTitle = 'Confirm Submission',
  confirmDescription = 'Please confirm that all information is correct before submitting.',
}: StepNavigationProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const hiddenSubmitRef = useRef<HTMLButtonElement>(null);

  const showConfirm = isLastStep && confirmBeforeSubmit;

  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 mt-6 pt-6 border-t border-border',
        className
      )}
    >
      <div className="flex items-center gap-3">
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isLoading}>
            {cancelLabel}
          </Button>
        )}
      </div>
      <div className="flex items-center gap-3">
        {!isFirstStep && (
          <Button type="button" variant="outline" onClick={onBack} disabled={isLoading}>
            <ChevronLeft className="mr-1 h-4 w-4" />
            {backLabel}
          </Button>
        )}
        {showConfirm ? (
          <>
            <Button type="button" onClick={() => setConfirmOpen(true)} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {submitLabel}
            </Button>
            <button ref={hiddenSubmitRef} type="submit" className="hidden" />
            <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
                  <AlertDialogDescription>{confirmDescription}</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={() => hiddenSubmitRef.current?.click()}>
                    Confirm
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </>
        ) : (
          <Button
            type={isLastStep ? 'submit' : 'button'}
            onClick={isLastStep ? undefined : onNext}
            disabled={isLoading}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isLastStep ? submitLabel : nextLabel}
            {!isLastStep && <ChevronRight className="ml-1 h-4 w-4" />}
          </Button>
        )}
      </div>
    </div>
  );
}
