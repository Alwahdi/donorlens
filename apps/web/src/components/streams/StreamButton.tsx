'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Brain, Mail, TrendingUp, BarChart3 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { useStreamContext, type StreamEntityType } from '@/hooks/useStreamContext';

interface StreamButtonProps {
  isStreaming?: boolean;
  hasActivity?: boolean;
}

const CONTEXT_HINTS: Partial<Record<StreamEntityType, { label: string; icon: typeof Brain }>> = {
  donor: { label: 'Analyze donor', icon: Brain },
  campaign: { label: 'Campaign insights', icon: BarChart3 },
  event: { label: 'Event analysis', icon: TrendingUp },
};

export function StreamButton({ isStreaming = false, hasActivity = false }: StreamButtonProps) {
  const { openPanel } = useStreamPanel();
  const pageContext = useStreamContext();
  const [hovered, setHovered] = useState(false);

  const contextHint = pageContext.isDetailPage ? CONTEXT_HINTS[pageContext.entityType] : null;

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex items-end gap-2"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Context hint pill */}
      <AnimatePresence>
        {hovered && contextHint && (
          <motion.div
            initial={{ opacity: 0, x: 8, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 8, scale: 0.95 }}
            transition={{ duration: 0.15 }}
            className="mb-1 flex items-center gap-1.5 rounded-full border border-border/60 bg-background/95 px-3 py-1.5 shadow-lg backdrop-blur-sm"
          >
            <contextHint.icon className="h-3 w-3 text-primary" />
            <span className="whitespace-nowrap text-[11px] font-medium text-foreground">
              {contextHint.label}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Orb button */}
      <button
        onClick={() => openPanel()}
        aria-label="Open Donix AI"
        className={cn(
          'relative h-12 w-12 rounded-full',
          'bg-gradient-to-br from-violet-500 to-violet-600',
          'shadow-lg shadow-violet-500/25',
          'flex items-center justify-center',
          'transition-all duration-200 hover:scale-105 hover:shadow-xl hover:shadow-violet-500/30 active:scale-95',
          isStreaming && 'animate-orb-think'
        )}
      >
        <Sparkles className="h-5 w-5 text-white" />

        {/* Activity indicator */}
        {hasActivity && !isStreaming && (
          <span className="absolute right-0.5 top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-violet-400" />
        )}

        {/* Streaming pulse ring */}
        {isStreaming && (
          <>
            <span className="absolute inset-0 animate-ping rounded-full bg-violet-500/20" />
            <span className="absolute -right-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-background bg-emerald-400">
              <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400" />
            </span>
          </>
        )}
      </button>
    </div>
  );
}
