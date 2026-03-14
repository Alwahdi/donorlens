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
  /**
   * "inline" renders as a flex sibling that reserves width (needs flex-row parent with height).
   * "overlay" renders as a fixed panel sliding in from the right viewport edge.
   * Default: "inline".
   */
  mode?: 'inline' | 'overlay';
  children: React.ReactNode;
  className?: string;
}

export function SidePanel({
  open,
  onClose,
  width = 340,
  showToggle = false,
  showClose = false,
  mode = 'inline',
  children,
  className,
}: SidePanelProps) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (open) {
      const raf = requestAnimationFrame(() => setVisible(true));
      return () => cancelAnimationFrame(raf);
    }
    setVisible(false);
  }, [open]);

  if (mode === 'overlay') {
    if (!open && !visible) return null;
    return (
      <>
        <div
          className={cn(
            'fixed inset-0 z-[60] bg-black/50 transition-opacity duration-300',
            visible ? 'opacity-100' : 'opacity-0 pointer-events-none'
          )}
          onClick={onClose}
        />
        <div
          className={cn(
            'fixed top-0 right-0 bottom-0 z-[61] bg-background/60 backdrop-blur-xl flex flex-col border-l shadow-2xl transition-transform duration-300 ease-out',
            visible ? 'translate-x-0' : 'translate-x-full',
            className
          )}
          style={{ width }}
        >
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
      </>
    );
  }

  return (
    <div
      className="shrink-0 relative transition-[width] duration-300 ease-out"
      style={{ width: visible ? width : 0 }}
    >
      {showToggle && visible && (
        <button
          onClick={onClose}
          aria-label="Close panel"
          className="absolute -left-3.5 top-6 z-10 flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card shadow-md hover:bg-accent hover:shadow-lg transition-all duration-200 hover:scale-110"
        >
          <ChevronRight className="h-3.5 w-3.5 text-foreground/70" />
        </button>
      )}

      <div
        className={cn(
          'absolute inset-y-0 right-0 z-[51] bg-background/60 backdrop-blur-xl flex flex-col border-l transition-transform duration-300 ease-out overflow-hidden',
          visible ? 'translate-x-0' : 'translate-x-full',
          className
        )}
        style={{ width }}
      >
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
