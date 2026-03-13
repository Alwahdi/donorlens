'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  Circle,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
  Building2,
  Upload,
  CreditCard,
  Heart,
  Megaphone,
  Mail,
  Calendar,
  Users,
  Palette,
  BarChart3,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useTour } from './TourProvider';
import { CHECKLIST_DEFS } from './tours';

const ICON_MAP: Record<string, React.ElementType> = {
  Building2,
  Upload,
  CreditCard,
  Heart,
  Megaphone,
  Mail,
  Calendar,
  Users,
  Palette,
  BarChart3,
};

export function TourChecklist() {
  const { checklist, checklistOpen, toggleChecklist, completeChecklistItem } = useTour();
  const [expandedItem, setExpandedItem] = useState<string | null>(null);

  const completedKeys = new Set((checklist ?? []).filter((c) => c.completed).map((c) => c.itemKey));
  const completedCount = completedKeys.size;
  const totalCount = CHECKLIST_DEFS.length;
  const progressPct = totalCount > 0 ? (completedCount / totalCount) * 100 : 0;

  if (completedCount >= totalCount) return null;

  return (
    <>
      {/* Floating trigger button */}
      <button
        onClick={toggleChecklist}
        className={cn(
          'fixed bottom-20 right-4 z-50 flex items-center gap-2',
          'rounded-full border border-border bg-card px-4 py-2.5 shadow-lg',
          'text-sm font-medium text-foreground transition-all',
          'hover:shadow-xl hover:border-primary/30',
          'md:bottom-5 md:right-[76px]',
          checklistOpen && 'hidden'
        )}
      >
        <div className="relative h-5 w-5">
          <svg className="h-5 w-5 -rotate-90" viewBox="0 0 20 20">
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="text-muted"
            />
            <circle
              cx="10"
              cy="10"
              r="8"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeDasharray={`${progressPct * 0.5} 100`}
              className="text-primary"
            />
          </svg>
        </div>
        <span>
          {completedCount}/{totalCount} setup
        </span>
      </button>

      {/* Checklist panel */}
      {checklistOpen && (
        <div
          className={cn(
            'fixed bottom-20 right-4 z-50 w-[360px] max-w-[calc(100vw-32px)]',
            'animate-in fade-in slide-in-from-bottom-4 duration-200',
            'rounded-xl border border-border bg-card shadow-2xl',
            'md:bottom-[72px] md:right-5'
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-border/50 px-4 py-3">
            <div>
              <h3 className="text-sm font-semibold text-foreground">Getting Started</h3>
              <p className="text-xs text-muted-foreground">
                {completedCount} of {totalCount} completed
              </p>
            </div>
            <button
              onClick={toggleChecklist}
              className="rounded-md p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Progress bar */}
          <div className="mx-4 mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
            <div
              className="h-full rounded-full bg-primary transition-all duration-500"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Items */}
          <div className="max-h-[400px] overflow-y-auto p-2 scrollbar-thin">
            {CHECKLIST_DEFS.map((def) => {
              const completed = completedKeys.has(def.key);
              const expanded = expandedItem === def.key;
              const Icon = ICON_MAP[def.icon] ?? Circle;

              return (
                <div key={def.key} className="group">
                  <button
                    onClick={() => setExpandedItem(expanded ? null : def.key)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
                      completed ? 'opacity-60' : 'hover:bg-accent'
                    )}
                  >
                    {completed ? (
                      <CheckCircle2 className="h-5 w-5 shrink-0 text-green-500" />
                    ) : (
                      <Icon className="h-5 w-5 shrink-0 text-muted-foreground" />
                    )}
                    <span
                      className={cn(
                        'flex-1 text-sm font-medium',
                        completed && 'line-through text-muted-foreground'
                      )}
                    >
                      {def.label}
                    </span>
                    {!completed &&
                      (expanded ? (
                        <ChevronUp className="h-3.5 w-3.5 text-muted-foreground" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
                      ))}
                  </button>

                  {expanded && !completed && (
                    <div className="mb-1 ml-11 mr-3 animate-in fade-in slide-in-from-top-1 duration-150">
                      <p className="mb-2 text-xs text-muted-foreground">{def.description}</p>
                      <div className="flex gap-2">
                        <Link
                          href={def.href}
                          onClick={toggleChecklist}
                          className="rounded-md bg-primary px-3 py-1 text-xs font-medium text-primary-foreground hover:bg-primary/90"
                        >
                          Go to{' '}
                          {def.label
                            .toLowerCase()
                            .replace(
                              /^(create|complete|connect|import|send|run|customize|invite|record)\s+/i,
                              ''
                            )}
                        </Link>
                        <button
                          onClick={() => completeChecklistItem(def.key)}
                          className="rounded-md border border-border px-3 py-1 text-xs font-medium text-muted-foreground hover:bg-accent"
                        >
                          Mark done
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* AI tip */}
          <div className="border-t border-border/50 px-4 py-3">
            <div className="flex items-start gap-2 rounded-lg bg-violet-500/5 px-3 py-2">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-500" />
              <p className="text-[11px] leading-relaxed text-violet-700 dark:text-violet-300">
                Ask Donix to help you with any of these steps — just open the AI assistant and
                describe what you need.
              </p>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
