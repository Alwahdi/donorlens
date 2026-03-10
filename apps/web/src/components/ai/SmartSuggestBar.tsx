'use client';

import { useState } from 'react';
import { Sparkles, Check, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { SmartSuggestion } from '@dl/api';

interface SmartSuggestBarProps {
  suggestions: SmartSuggestion[];
  onAccept: (suggestion: SmartSuggestion) => void;
  className?: string;
  label?: string;
}

export function SmartSuggestBar({
  suggestions,
  onAccept,
  className,
  label = 'AI Suggestions',
}: SmartSuggestBarProps) {
  const [dismissed, setDismissed] = useState<Set<string>>(new Set());
  const [accepted, setAccepted] = useState<string | null>(null);

  const visible = suggestions.filter((s) => !dismissed.has(s.id));
  if (visible.length === 0) return null;

  const handleAccept = (suggestion: SmartSuggestion) => {
    setAccepted(suggestion.id);
    onAccept(suggestion);
    setTimeout(() => setAccepted(null), 1500);
  };

  const handleDismiss = (id: string) => {
    setDismissed((prev) => new Set([...prev, id]));
  };

  return (
    <div className={cn('rounded-lg border border-violet-500/20 bg-violet-500/5 p-3', className)}>
      <div className="flex items-center gap-1.5 mb-2">
        <Sparkles className="h-3 w-3 text-violet-500" />
        <span className="text-[11px] font-semibold text-violet-700 dark:text-violet-400">
          {label}
        </span>
      </div>
      <div className="space-y-1.5">
        {visible.map((s) => (
          <div
            key={s.id}
            className={cn(
              'flex items-center gap-2 rounded-md border border-border/40 bg-background px-3 py-2 transition-all',
              accepted === s.id && 'border-emerald-500/40 bg-emerald-500/5'
            )}
          >
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium text-foreground">{s.title}</p>
              <p className="text-[11px] text-muted-foreground">{s.description}</p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {accepted === s.id ? (
                <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                  <Check className="h-3 w-3" /> Applied
                </span>
              ) : (
                <>
                  <button
                    onClick={() => handleAccept(s)}
                    className="rounded-md bg-primary/10 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors"
                  >
                    Use this
                  </button>
                  <button
                    onClick={() => handleDismiss(s.id)}
                    className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/40 hover:text-muted-foreground hover:bg-accent transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
