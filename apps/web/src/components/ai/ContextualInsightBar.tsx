'use client';

import { useRouter } from 'next/navigation';
import { Sparkles, ChevronRight, Lightbulb, AlertTriangle, TrendingUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import type { ContextualInsight } from '@dl/api';

const SEVERITY_STYLES: Record<string, { border: string; bg: string; icon: string }> = {
  info: { border: 'border-blue-500/20', bg: 'bg-blue-500/5', icon: 'text-blue-500' },
  warning: { border: 'border-amber-500/20', bg: 'bg-amber-500/5', icon: 'text-amber-500' },
  opportunity: {
    border: 'border-emerald-500/20',
    bg: 'bg-emerald-500/5',
    icon: 'text-emerald-500',
  },
};

const SEVERITY_ICONS: Record<string, React.ElementType> = {
  info: Lightbulb,
  warning: AlertTriangle,
  opportunity: TrendingUp,
};

interface ContextualInsightBarProps {
  insights: ContextualInsight[];
  className?: string;
}

export function ContextualInsightBar({ insights, className }: ContextualInsightBarProps) {
  const router = useRouter();
  const { openPanel } = useStreamPanel();

  if (insights.length === 0) return null;

  const handleAction = (insight: ContextualInsight) => {
    if (!insight.suggestedAction) return;
    const { action, params } = insight.suggestedAction;
    if (action === 'navigate' && params.href) {
      router.push(params.href as string);
    } else if (action === 'stream_prompt' && params.prompt) {
      openPanel(params.prompt as string);
    }
  };

  return (
    <div className={cn('space-y-2', className)}>
      <div className="flex items-center gap-1.5 mb-1">
        <Sparkles className="h-3 w-3 text-violet-500" />
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
          AI Insights
        </span>
      </div>
      {insights.map((insight, i) => {
        const styles = SEVERITY_STYLES[insight.severity] ?? SEVERITY_STYLES.info;
        const Icon = SEVERITY_ICONS[insight.severity] ?? Lightbulb;
        return (
          <div
            key={i}
            className={cn(
              'flex items-start gap-3 rounded-lg border px-3.5 py-2.5',
              styles.border,
              styles.bg
            )}
          >
            <Icon className={cn('h-4 w-4 mt-0.5 shrink-0', styles.icon)} />
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-medium text-foreground">{insight.title}</p>
              <p className="text-[11px] text-muted-foreground mt-0.5">{insight.description}</p>
            </div>
            {insight.suggestedAction && (
              <button
                onClick={() => handleAction(insight)}
                className="flex items-center gap-1 shrink-0 rounded-md border border-primary/20 bg-primary/5 px-2 py-1 text-[11px] font-medium text-primary hover:bg-primary/10 transition-colors"
              >
                {insight.suggestedAction.label}
                <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}
