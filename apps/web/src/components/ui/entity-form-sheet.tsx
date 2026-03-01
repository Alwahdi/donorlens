'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetFooter,
} from '@dl/ui/components/ui/sheet';
import { Button } from '@dl/ui/components/ui/button';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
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
}: EntityFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col p-0 sm:max-w-md gap-0">
        {/* Fixed header */}
        <SheetHeader className="shrink-0 border-b border-border/60 px-6 py-4">
          <SheetTitle className="text-[15px] font-semibold">{title}</SheetTitle>
          {subtitle && <SheetDescription className="text-[12px]">{subtitle}</SheetDescription>}
        </SheetHeader>

        {/* Scrollable body */}
        <ScrollArea className="flex-1">
          <form id="entity-form" onSubmit={onSubmit} className="space-y-4 px-6 py-5">
            {children}
          </form>
        </ScrollArea>

        {/* Fixed footer */}
        <SheetFooter className="shrink-0 border-t border-border/60 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button type="submit" form="entity-form" size="sm" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
