'use client';

import { useEffect, useState, useRef } from 'react';
import { X, ChevronRight, ChevronLeft, SkipForward } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { TourStepDef } from './tours';

interface TourTooltipProps {
  step: TourStepDef;
  stepIndex: number;
  totalSteps: number;
  targetRect: DOMRect | null;
  aiContent?: string | null;
  onNext: () => void;
  onPrev: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}

export function TourTooltip({
  step,
  stepIndex,
  totalSteps,
  targetRect,
  aiContent,
  onNext,
  onPrev,
  onSkip,
  onDismiss,
}: TourTooltipProps) {
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<React.CSSProperties>({});

  useEffect(() => {
    if (!tooltipRef.current) return;

    const tooltip = tooltipRef.current;
    const tooltipRect = tooltip.getBoundingClientRect();
    const placement = step.placement ?? 'bottom';
    const gap = 16;

    if (!targetRect) {
      setPosition({
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        zIndex: 10000,
      });
      return;
    }

    let top: number;
    let left: number;

    switch (placement) {
      case 'bottom':
        top = targetRect.bottom + gap;
        left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
        break;
      case 'top':
        top = targetRect.top - tooltipRect.height - gap;
        left = targetRect.left + targetRect.width / 2 - tooltipRect.width / 2;
        break;
      case 'right':
        top = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2;
        left = targetRect.right + gap;
        break;
      case 'left':
        top = targetRect.top + targetRect.height / 2 - tooltipRect.height / 2;
        left = targetRect.left - tooltipRect.width - gap;
        break;
    }

    // Keep within viewport
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    left = Math.max(16, Math.min(left, vw - tooltipRect.width - 16));
    top = Math.max(16, Math.min(top, vh - tooltipRect.height - 16));

    setPosition({ position: 'fixed', top, left, zIndex: 10000 });
  }, [targetRect, step.placement]);

  const isLast = stepIndex === totalSteps - 1;
  const isFirst = stepIndex === 0;

  return (
    <div
      ref={tooltipRef}
      style={position}
      className={cn(
        'w-[380px] max-w-[calc(100vw-32px)]',
        'rounded-xl border border-border bg-card shadow-2xl',
        'animate-in fade-in slide-in-from-bottom-2 duration-200'
      )}
    >
      {/* Progress bar */}
      <div className="h-1 overflow-hidden rounded-t-xl bg-muted">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${((stepIndex + 1) / totalSteps) * 100}%` }}
        />
      </div>

      <div className="p-5">
        {/* Header */}
        <div className="mb-3 flex items-start justify-between">
          <div>
            <span className="mb-1 inline-block rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
              Step {stepIndex + 1} of {totalSteps}
            </span>
            <h3 className="text-sm font-semibold text-foreground">{step.title}</h3>
          </div>
          <button
            onClick={onDismiss}
            className="-mr-1 -mt-1 rounded-md p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            aria-label="Close tour"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <p className="mb-1 text-sm leading-relaxed text-muted-foreground">{step.content}</p>

        {/* AI-generated contextual content */}
        {aiContent && (
          <div className="mb-3 mt-2 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2">
            <p className="text-xs leading-relaxed text-primary">{aiContent}</p>
          </div>
        )}

        {/* Interactive step hint */}
        {step.interactive && (
          <div className="mb-3 mt-2 flex items-center gap-2 rounded-lg bg-amber-500/10 px-3 py-2">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500" />
            </span>
            <span className="text-xs font-medium text-amber-700 dark:text-amber-300">
              Try it: {step.interactive.action}
            </span>
          </div>
        )}

        {/* Actions */}
        <div className="mt-4 flex items-center justify-between">
          <button
            onClick={onSkip}
            className="text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <span className="flex items-center gap-1">
              <SkipForward className="h-3 w-3" />
              Skip
            </span>
          </button>

          <div className="flex gap-2">
            {!isFirst && (
              <button
                onClick={onPrev}
                className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium transition-colors hover:bg-accent"
              >
                <ChevronLeft className="h-3 w-3" /> Back
              </button>
            )}
            <button
              onClick={onNext}
              className="flex items-center gap-1 rounded-lg bg-primary px-4 py-1.5 text-xs font-medium text-primary-foreground transition-colors hover:bg-primary/90"
            >
              {isLast ? 'Finish' : 'Next'}
              <ChevronRight className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
