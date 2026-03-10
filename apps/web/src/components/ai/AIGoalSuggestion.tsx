'use client';

import { Sparkles, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useCampaignGoalSuggestionQuery } from '@dl/api';

interface AIGoalSuggestionProps {
  onAccept: (goal: number) => void;
  className?: string;
}

export function AIGoalSuggestion({ onAccept, className }: AIGoalSuggestionProps) {
  const { data: suggestion, isLoading } = useCampaignGoalSuggestionQuery();

  if (isLoading || !suggestion) return null;

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg border border-violet-500/20 bg-violet-500/5 px-3.5 py-2.5',
        className
      )}
    >
      <Sparkles className="h-4 w-4 text-violet-500 shrink-0" />
      <div className="flex-1 min-w-0">
        <p className="text-[12px] font-medium text-foreground">{suggestion.title}</p>
        <p className="text-[11px] text-muted-foreground">{suggestion.description}</p>
      </div>
      <button
        onClick={() => onAccept(suggestion.data.suggestedGoal as number)}
        className="flex items-center gap-1 rounded-md bg-primary/10 px-2.5 py-1.5 text-[11px] font-medium text-primary hover:bg-primary/20 transition-colors shrink-0"
      >
        <Check className="h-3 w-3" />
        Use this
      </button>
    </div>
  );
}
