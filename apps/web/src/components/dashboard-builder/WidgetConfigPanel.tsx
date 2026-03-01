'use client';

import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@dl/ui/components/ui/sheet';
import type { WidgetInstance } from '@dl/api';
import { getCatalogEntry } from './lib/widget-registry';

interface WidgetConfigPanelProps {
  widget: WidgetInstance | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WidgetConfigPanel({ widget, open, onOpenChange }: WidgetConfigPanelProps) {
  const entry = widget ? getCatalogEntry(widget.type) : null;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-80 sm:w-96">
        <SheetHeader>
          <SheetTitle>{entry?.label ?? 'Widget'} Settings</SheetTitle>
          <SheetDescription>Configure this widget&apos;s display options.</SheetDescription>
        </SheetHeader>

        {widget && (
          <div className="mt-6 space-y-4">
            <div className="text-sm">
              <span className="text-muted-foreground">Type:</span>{' '}
              <span className="font-medium">{widget.type}</span>
            </div>
            <div className="text-sm">
              <span className="text-muted-foreground">Position:</span>{' '}
              <span className="font-medium">
                ({widget.x}, {widget.y})
              </span>
            </div>
            <div className="text-sm">
              <span className="text-muted-foreground">Size:</span>{' '}
              <span className="font-medium">
                {widget.w} x {widget.h}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Per-widget date filters and advanced configuration coming in a future release.
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
