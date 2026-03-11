'use client';

import { useState, useEffect } from 'react';
import { Sparkles, X, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTour } from './TourProvider';

export function DonixNarrator() {
  const { active, recommendation, track, stepIndex, steps, startTour, dismissTour } = useTour();
  const [visible, setVisible] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [typing, setTyping] = useState(true);
  const [displayedText, setDisplayedText] = useState('');

  const greeting = recommendation?.greeting ?? '';

  // Show narrator when tour starts or when recommendation is available
  useEffect(() => {
    if (dismissed) return;
    if (active && stepIndex === 0 && greeting) {
      setVisible(true);
      setTyping(true);
      setDisplayedText('');
    }
  }, [active, stepIndex, greeting, dismissed]);

  // Typewriter effect
  useEffect(() => {
    if (!visible || !typing || !greeting) return;
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setDisplayedText(greeting.slice(0, i));
      if (i >= greeting.length) {
        setTyping(false);
        clearInterval(interval);
      }
    }, 20);
    return () => clearInterval(interval);
  }, [visible, typing, greeting]);

  // Auto-hide after displaying
  useEffect(() => {
    if (!visible || typing) return;
    const timer = setTimeout(() => setVisible(false), 8000);
    return () => clearTimeout(timer);
  }, [visible, typing]);

  const handleDismiss = () => {
    setVisible(false);
    setDismissed(true);
  };

  const handleSuggestionClick = (action: string) => {
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className={cn(
        'fixed bottom-24 right-4 z-[10001] w-[340px] max-w-[calc(100vw-32px)]',
        'animate-in fade-in slide-in-from-bottom-4 duration-300',
        'md:bottom-20'
      )}
    >
      <div className="rounded-2xl border border-border bg-card shadow-2xl">
        {/* Donix avatar header */}
        <div className="flex items-center gap-3 border-b border-border/50 px-4 py-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-violet-500/20">
            <Sparkles className="h-4 w-4 text-white" />
          </div>
          <div className="flex-1">
            <span className="text-sm font-semibold text-foreground">Donix</span>
            <span className="ml-2 text-[10px] text-muted-foreground">AI Assistant</span>
          </div>
          <button
            onClick={handleDismiss}
            className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Message */}
        <div className="px-4 py-3">
          <p className="text-sm leading-relaxed text-foreground">
            {displayedText}
            {typing && <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-primary" />}
          </p>
        </div>

        {/* Suggested actions */}
        {!typing &&
          recommendation?.suggestedActions &&
          recommendation.suggestedActions.length > 0 && (
            <div className="border-t border-border/50 px-4 py-3">
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                Suggested next steps
              </p>
              <div className="space-y-1.5">
                {recommendation.suggestedActions.map((action, i) => (
                  <button
                    key={i}
                    onClick={() => handleSuggestionClick(action)}
                    className="flex w-full items-center gap-2 rounded-lg border border-border/50 px-3 py-2 text-left text-xs text-foreground transition-colors hover:border-primary/30 hover:bg-primary/5"
                  >
                    <ChevronRight className="h-3 w-3 shrink-0 text-primary" />
                    <span>{action}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
      </div>

      {/* Speech bubble tail */}
      <div className="absolute -bottom-2 right-8 h-4 w-4 rotate-45 border-b border-r border-border bg-card" />
    </div>
  );
}
