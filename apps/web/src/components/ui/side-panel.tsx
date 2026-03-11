'use client';

import { useEffect, useState } from 'react';
import { ChevronRight, X } from 'lucide-react';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@dl/ui/lib/utils';

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  /** Panel width in px — default 340 */
  width?: number;
  /** Show the chevron toggle on the left edge */
  showToggle?: boolean;
  /** Show X close button in top-right corner */
  showClose?: boolean;
  children: React.ReactNode;
  className?: string;
}

export function SidePanel({
  open,
  onClose,
  width = 340,
  showToggle = false,
  showClose = false,
  children,
  className,
}: SidePanelProps) {
  // Defer the visible state by one frame so the first open animates
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      // Mount in closed position, then animate open on next frame
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
  }, [open]);

  return (
    <div
      className="shrink-0 relative transition-[width] duration-300 ease-out"
      style={{ width: visible ? width : 0 }}
    >
      {/* Chevron toggle */}
      {showToggle && visible && (
        <button
          onClick={onClose}
          className="absolute -left-3 top-6 z-10 flex h-6 w-6 items-center justify-center rounded-full border bg-background shadow-sm hover:bg-muted transition-all duration-200 hover:scale-110"
        >
          <ChevronRight className="h-3.5 w-3.5 text-muted-foreground rotate-180 transition-transform duration-300 ease-out" />
        </button>
      )}

      <div
        className={cn(
          'absolute inset-y-0 right-0 bg-background flex flex-col border-l transition-transform duration-300 ease-out overflow-hidden',
          visible ? 'translate-x-0' : 'translate-x-full',
          className
        )}
        style={{ width }}
      >
        {/* Close button */}
        {showClose && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-3 top-3 z-10 h-7 w-7"
            onClick={onClose}
          >
            <X className="h-3.5 w-3.5" />
          </Button>
        )}
        {children}
      </div>
    </div>
  );
}
