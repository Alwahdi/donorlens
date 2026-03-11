'use client';

import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTour } from './TourProvider';

interface FeatureHotspotProps {
  id: string;
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

const STORAGE_PREFIX = 'dl-hotspot-seen-';

export function FeatureHotspot({
  id,
  target,
  title,
  content,
  placement = 'bottom',
}: FeatureHotspotProps) {
  const { active: tourActive } = useTour();
  const [visible, setVisible] = useState(false);
  const [showTip, setShowTip] = useState(false);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const dotRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (tourActive) {
      setVisible(false);
      return;
    }

    try {
      const seen = localStorage.getItem(`${STORAGE_PREFIX}${id}`);
      if (seen) return;
    } catch {}

    const timer = setTimeout(() => {
      const el = document.querySelector(target);
      if (el) {
        setRect(el.getBoundingClientRect());
        setVisible(true);
      }
    }, 3000);

    return () => clearTimeout(timer);
  }, [id, target, tourActive]);

  const dismiss = () => {
    setVisible(false);
    setShowTip(false);
    try {
      localStorage.setItem(`${STORAGE_PREFIX}${id}`, 'true');
    } catch {}
  };

  if (!visible || !rect) return null;

  const dotStyle: React.CSSProperties = {
    position: 'fixed',
    top: rect.top + rect.height / 2 - 6,
    left: rect.right + 4,
    zIndex: 45,
  };

  return (
    <>
      {/* Pulsing dot */}
      <button
        ref={dotRef}
        onClick={() => setShowTip(!showTip)}
        style={dotStyle}
        className="group"
        aria-label={`Feature tip: ${title}`}
      >
        <span className="relative flex h-3 w-3">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
          <span className="relative inline-flex h-3 w-3 rounded-full bg-primary shadow-lg shadow-primary/40" />
        </span>
      </button>

      {/* Tooltip */}
      {showTip && (
        <div
          className={cn(
            'fixed z-50 w-[260px] rounded-xl border border-border bg-card p-4 shadow-xl',
            'animate-in fade-in slide-in-from-bottom-2 duration-150'
          )}
          style={{
            top: placement === 'bottom' ? rect.bottom + 16 : rect.top - 16,
            left: rect.left,
            ...(placement === 'top' && { transform: 'translateY(-100%)' }),
          }}
        >
          <div className="mb-2 flex items-start justify-between">
            <h4 className="text-xs font-semibold text-foreground">{title}</h4>
            <button
              onClick={dismiss}
              className="-mr-1 -mt-1 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">{content}</p>
          <button
            onClick={dismiss}
            className="mt-3 text-xs font-medium text-primary hover:text-primary/80"
          >
            Got it
          </button>
        </div>
      )}
    </>
  );
}
