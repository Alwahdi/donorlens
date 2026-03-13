'use client';

import { useEffect, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface TourSpotlightProps {
  target: string;
  active: boolean;
  onRectChange: (rect: DOMRect | null) => void;
  onClick: () => void;
}

export function TourSpotlight({ target, active, onRectChange, onClick }: TourSpotlightProps) {
  const [rect, setRect] = useState<DOMRect | null>(null);

  useEffect(() => {
    if (!active) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClick();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [active, onClick]);

  const updateRect = useCallback(() => {
    const el = document.querySelector(target);
    if (el) {
      const r = el.getBoundingClientRect();
      setRect(r);
      onRectChange(r);
      el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    } else {
      setRect(null);
      onRectChange(null);
    }
  }, [target, onRectChange]);

  useEffect(() => {
    if (!active) return;
    // Allow time for route navigation
    const timer = setTimeout(updateRect, 400);
    return () => clearTimeout(timer);
  }, [active, target, updateRect]);

  useEffect(() => {
    if (!active) return;
    const handleResize = () => updateRect();
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', handleResize, true);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', handleResize, true);
    };
  }, [active, updateRect]);

  if (!active) return null;

  const padding = 6;

  return (
    <>
      {/* Full-screen overlay with cutout */}
      <div className="fixed inset-0 z-[9998]" onClick={onClick}>
        <svg className="h-full w-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <mask id="tour-spotlight-mask">
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              {rect && (
                <rect
                  x={rect.left - padding}
                  y={rect.top - padding}
                  width={rect.width + padding * 2}
                  height={rect.height + padding * 2}
                  rx="8"
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="rgba(0,0,0,0.5)"
            mask="url(#tour-spotlight-mask)"
          />
        </svg>
      </div>

      {/* Spotlight ring */}
      {rect && (
        <div
          className={cn(
            'pointer-events-none fixed z-[9999] rounded-lg',
            'ring-2 ring-primary/60 shadow-[0_0_0_4px_rgba(var(--primary-rgb,99,102,241),0.15)]',
            'transition-all duration-300 ease-out'
          )}
          style={{
            top: rect.top - padding,
            left: rect.left - padding,
            width: rect.width + padding * 2,
            height: rect.height + padding * 2,
          }}
        />
      )}
    </>
  );
}
