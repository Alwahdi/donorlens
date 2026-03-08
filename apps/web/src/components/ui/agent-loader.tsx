'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@dl/ui/lib/utils';

// ─── Agent Dots ─────────────────────────────────────────────────────────────
// Replaces all Loader2 animate-spin instances. 3 dots that breathe in sequence.

interface AgentDotsProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function AgentDots({ size = 'sm', className }: AgentDotsProps) {
  return (
    <span
      className={cn(
        'agent-dots',
        size === 'md' && 'agent-dots-md',
        size === 'lg' && 'agent-dots-lg',
        className
      )}
    >
      <span />
      <span />
      <span />
    </span>
  );
}

// ─── Agent Orb ──────────────────────────────────────────────────────────────
// Gradient sphere that breathes. Replaces page-center spinners.

interface AgentOrbProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function AgentOrb({ size = 'md', className }: AgentOrbProps) {
  const sizeMap = { sm: 'h-6 w-6', md: 'h-10 w-10', lg: 'h-14 w-14' };

  return (
    <div
      className={cn(
        'agent-orb rounded-full',
        'bg-gradient-to-br from-primary/80 via-primary/60 to-primary/40',
        sizeMap[size],
        className
      )}
    />
  );
}

// ─── Agent Shimmer Block ────────────────────────────────────────────────────
// Neural shimmer skeleton line. Replaces gray animate-pulse boxes.

interface AgentShimmerProps {
  className?: string;
  style?: React.CSSProperties;
}

export function AgentShimmer({ className, style }: AgentShimmerProps) {
  return <div className={cn('agent-shimmer', className)} style={style} />;
}

// ─── Agent Status Text ──────────────────────────────────────────────────────
// Cycling contextual phrases that narrate what the system is doing.

interface AgentStatusProps {
  phrases: string[];
  interval?: number;
  className?: string;
}

export function AgentStatus({ phrases, interval = 2400, className }: AgentStatusProps) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % phrases.length);
    }, interval);
    return () => clearInterval(timer);
  }, [phrases.length, interval]);

  return (
    <div className={cn('relative h-5 overflow-hidden', className)}>
      <AnimatePresence mode="wait">
        <motion.p
          key={index}
          initial={{ opacity: 0, y: 6, filter: 'blur(2px)' }}
          animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
          exit={{ opacity: 0, y: -6, filter: 'blur(2px)' }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
          className="absolute inset-0 text-[12px] text-muted-foreground"
        >
          {phrases[index]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

// ─── Agent Progress Bar ─────────────────────────────────────────────────────
// Thin gradient line with glow. For page-level loading.

interface AgentProgressProps {
  className?: string;
}

export function AgentProgress({ className }: AgentProgressProps) {
  return <div className={cn('agent-progress-bar', className)} />;
}

// ─── Agent Loader (Composite) ───────────────────────────────────────────────
// All-in-one loading component with variants.

interface AgentLoaderProps {
  variant?: 'dots' | 'orb' | 'shimmer' | 'inline' | 'page' | 'full';
  label?: string;
  phrases?: string[];
  className?: string;
}

export function AgentLoader({
  variant = 'dots',
  label,
  phrases,
  className,
}: AgentLoaderProps) {
  if (variant === 'inline') {
    return (
      <span className={cn('inline-flex items-center gap-1.5', className)}>
        <AgentDots size="sm" />
        {label && <span className="text-[12px] text-muted-foreground">{label}</span>}
      </span>
    );
  }

  if (variant === 'dots') {
    return (
      <div className={cn('flex items-center gap-2', className)}>
        <AgentDots size="md" className="text-primary" />
        {label && <span className="text-[13px] text-muted-foreground">{label}</span>}
      </div>
    );
  }

  if (variant === 'shimmer') {
    return <AgentShimmer className={cn('h-4 w-full', className)} />;
  }

  if (variant === 'orb') {
    return (
      <div className={cn('flex flex-col items-center gap-3', className)}>
        <AgentOrb />
        {phrases ? (
          <AgentStatus phrases={phrases} />
        ) : label ? (
          <p className="text-[12px] text-muted-foreground">{label}</p>
        ) : null}
      </div>
    );
  }

  if (variant === 'page') {
    return (
      <div className={cn('flex flex-col items-center justify-center gap-4 py-20', className)}>
        <AgentOrb size="lg" />
        {phrases ? (
          <AgentStatus phrases={phrases} className="text-center" />
        ) : label ? (
          <p className="text-[13px] text-muted-foreground">{label}</p>
        ) : null}
        <AgentProgress className="max-w-[180px]" />
      </div>
    );
  }

  // variant === 'full'
  return (
    <div
      className={cn(
        'flex min-h-screen items-center justify-center bg-background',
        className
      )}
    >
      <div className="flex flex-col items-center gap-5">
        <AgentOrb size="lg" />
        {phrases ? (
          <AgentStatus phrases={phrases} className="text-center" />
        ) : label ? (
          <p className="text-[13px] text-muted-foreground">{label}</p>
        ) : null}
        <AgentProgress className="max-w-[200px]" />
      </div>
    </div>
  );
}

// ─── Materialize ────────────────────────────────────────────────────────────
// Blur-to-sharp reveal wrapper. Content appears through a frosted glass effect.

interface MaterializeProps {
  isLoading: boolean;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  className?: string;
  stagger?: boolean;
}

export function Materialize({
  isLoading,
  children,
  fallback,
  className,
  stagger = false,
}: MaterializeProps) {
  if (isLoading) {
    return fallback ?? (
      <div className={cn('space-y-3', className)}>
        <AgentShimmer className="h-5 w-3/4" />
        <AgentShimmer className="h-5 w-1/2" />
        <AgentShimmer className="h-5 w-2/3" />
      </div>
    );
  }

  return (
    <div className={cn(stagger ? 'agent-materialize-stagger' : 'agent-materialize', className)}>
      {children}
    </div>
  );
}

// ─── Agent Button Loader ────────────────────────────────────────────────────
// Drop-in replacement for `<Loader2 className="animate-spin" />` inside buttons.

interface AgentButtonLoaderProps {
  label?: string;
  className?: string;
}

export function AgentButtonLoader({ label, className }: AgentButtonLoaderProps) {
  return (
    <span className={cn('inline-flex items-center gap-1.5', className)}>
      <AgentDots size="sm" />
      {label && <span>{label}</span>}
    </span>
  );
}

// ─── Agent Awareness Dot ────────────────────────────────────────────────────
// Tiny breathing dot for sidebar/header to show system is alive.

interface AgentAwarenessDotProps {
  active?: boolean;
  className?: string;
}

export function AgentAwarenessDot({ active = false, className }: AgentAwarenessDotProps) {
  return (
    <span
      className={cn(
        'inline-block h-1.5 w-1.5 rounded-full bg-primary',
        active ? 'agent-aware-active' : 'agent-aware',
        className
      )}
    />
  );
}

// ─── Agent Confirm Flash ────────────────────────────────────────────────────
// Wrap around an element to flash green on success.

interface AgentConfirmProps {
  show: boolean;
  children: React.ReactNode;
  className?: string;
}

export function AgentConfirm({ show, children, className }: AgentConfirmProps) {
  const [flash, setFlash] = useState(false);
  const prevShow = useRef(show);

  useEffect(() => {
    if (prevShow.current && !show) {
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 600);
      return () => clearTimeout(t);
    }
    prevShow.current = show;
  }, [show]);

  return (
    <div className={cn(flash && 'agent-confirm', className)}>
      {children}
    </div>
  );
}
