'use client';

import { useId } from 'react';
import { Loader2 } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { SidePanel } from '@/components/ui/side-panel';
import type { FormEvent } from 'react';

interface EntityFormSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  isSubmitting?: boolean;
  children: React.ReactNode;
  submitLabel?: string;
  mode?: 'inline' | 'overlay';
}

export function EntityFormSheet({
  open,
  onClose,
  title,
  subtitle,
  onSubmit,
  isSubmitting = false,
  children,
  submitLabel = 'Save',
  mode = 'overlay',
}: EntityFormSheetProps) {
  const formId = useId();

  return (
    <SidePanel open={open} onClose={onClose} width={340} showToggle mode={mode}>
      {/* Header */}
      <div className="shrink-0 border-b border-border/60 px-5 py-4">
        <h2 className="text-[15px] font-semibold">{title}</h2>
        {subtitle && <p className="text-[12px] text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>

      {/* Scrollable body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <form id={formId} onSubmit={onSubmit} className="space-y-4 px-5 py-5">
          {children}
        </form>
      </div>

      {/* Footer — extra bottom padding to clear floating AI/onboarding buttons */}
      <div className="shrink-0 border-t border-border/60 px-5 pt-4 pb-16 flex items-center justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          form={formId}
          size="sm"
          disabled={isSubmitting}
          className="min-w-[100px]"
        >
          {isSubmitting ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
              Saving...
            </>
          ) : (
            submitLabel
          )}
        </Button>
      </div>
    </SidePanel>
  );
}
