'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Sparkles,
  X,
  DollarSign,
  TrendingUp,
  TrendingDown,
  Minus,
  Users,
  ChevronRight,
  AlertTriangle,
  Gift,
  Clock,
  Target,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAIBriefingQuery } from '@dl/api';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import type { BriefingNudge } from '@dl/api';

const NUDGE_ICONS: Record<string, React.ElementType> = {
  lapsing_donor: AlertTriangle,
  overdue_thankyou: Clock,
  campaign_ending: Target,
  giving_spike: Gift,
  milestone: TrendingUp,
  segment_opportunity: Users,
};

const SEVERITY_STYLES: Record<string, string> = {
  info: 'border-blue-500/20 bg-blue-500/5',
  warning: 'border-amber-500/20 bg-amber-500/5',
  opportunity: 'border-emerald-500/20 bg-emerald-500/5',
};

const SEVERITY_ICON_STYLES: Record<string, string> = {
  info: 'text-blue-500',
  warning: 'text-amber-500',
  opportunity: 'text-emerald-500',
};

const HIGHLIGHT_ICONS: Record<string, React.ElementType> = {
  dollar: DollarSign,
  trending: TrendingUp,
  users: Users,
};

export function DailyBriefing() {
  const { data: briefing, isLoading } = useAIBriefingQuery();
  const [dismissed, setDismissed] = useState(false);
  const router = useRouter();
  const { openPanel } = useStreamPanel();

  if (dismissed || isLoading || !briefing) return null;

  const handleNudgeAction = (nudge: BriefingNudge) => {
    if (!nudge.suggestedAction) return;
    const { action, params } = nudge.suggestedAction;
    if (action === 'navigate' && params.href) {
      router.push(params.href);
    } else if (action === 'stream_prompt' && params.prompt) {
      openPanel(params.prompt as string);
    }
  };

  return (
    <div className="rounded-xl border border-border/60 bg-card overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/40 bg-gradient-to-r from-violet-500/5 via-transparent to-transparent">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-violet-500/10">
            <Sparkles className="h-3.5 w-3.5 text-violet-500" />
          </div>
          <div>
            <p className="text-[14px] font-semibold text-foreground">{briefing.greeting}</p>
            <p className="text-[11px] text-muted-foreground">Here's what's happening</p>
          </div>
        </div>
        <button
          onClick={() => setDismissed(true)}
          className="flex h-6 w-6 items-center justify-center rounded-md text-muted-foreground/40 hover:text-muted-foreground hover:bg-accent transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Highlights */}
      <div className="grid grid-cols-3 divide-x divide-border/40 border-b border-border/40">
        {briefing.highlights.map((h, i) => {
          const Icon = HIGHLIGHT_ICONS[h.icon] ?? DollarSign;
          const TrendIcon =
            h.trend === 'up' ? TrendingUp : h.trend === 'down' ? TrendingDown : Minus;
          return (
            <div key={i} className="px-5 py-3">
              <div className="flex items-center gap-1.5 mb-1">
                <Icon className="h-3 w-3 text-muted-foreground/60" />
                <span className="text-[11px] text-muted-foreground">{h.label}</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-[18px] font-semibold tabular-nums text-foreground">
                  {h.value}
                </span>
                {h.trend && h.trend !== 'flat' && (
                  <span
                    className={cn(
                      'flex items-center gap-0.5 text-[11px] font-medium tabular-nums',
                      h.trend === 'up' ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-500'
                    )}
                  >
                    <TrendIcon className="h-3 w-3" />
                    {h.changePercent != null && `${Math.abs(h.changePercent)}%`}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Nudges */}
      {briefing.nudges.length > 0 && (
        <div className="px-5 py-3 space-y-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-2">
            Needs attention
          </p>
          {briefing.nudges.slice(0, 4).map((nudge) => {
            const Icon = NUDGE_ICONS[nudge.type] ?? Sparkles;
            return (
              <button
                key={nudge.id}
                onClick={() => handleNudgeAction(nudge)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-accent/50',
                  SEVERITY_STYLES[nudge.severity]
                )}
              >
                <Icon
                  className={cn('h-4 w-4 mt-0.5 shrink-0', SEVERITY_ICON_STYLES[nudge.severity])}
                />
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-medium text-foreground">{nudge.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-1">
                    {nudge.description}
                  </p>
                </div>
                {nudge.suggestedAction && (
                  <div className="flex items-center gap-1 shrink-0">
                    <span className="text-[11px] font-medium text-primary">
                      {nudge.suggestedAction.label}
                    </span>
                    <ChevronRight className="h-3 w-3 text-primary" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
