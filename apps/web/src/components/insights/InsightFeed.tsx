'use client';

import { AnimatePresence, motion } from 'framer-motion';
import { useInsightListQuery, useInsightMutations } from '@dl/api';
import type { InsightListFilters } from '@dl/api';
import { InsightCard } from './InsightCard';
import { Sparkles, Inbox } from 'lucide-react';

interface InsightFeedProps {
  filters?: InsightListFilters;
  compact?: boolean;
}

export function InsightFeed({ filters = {}, compact = false }: InsightFeedProps) {
  const { data: insights, isLoading, error } = useInsightListQuery(filters);
  const { markRead, dismiss, generate } = useInsightMutations();

  return (
    <div className="flex flex-col gap-3">
      {!compact && (
        <div className="flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-foreground">
            AI Insights
          </h3>
          <button
            onClick={() => generate.mutate()}
            disabled={generate.isPending}
            className="inline-flex items-center gap-1.5 rounded-md bg-violet-600 px-3 py-1.5 text-xs font-medium text-white shadow-sm hover:bg-violet-500 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {generate.isPending ? 'Generating...' : 'Generate Insights'}
          </button>
        </div>
      )}

      {isLoading && (
        <div className="flex items-center justify-center py-8">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
            className="h-6 w-6 rounded-full border-2 border-violet-200 border-t-violet-600"
          />
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-800 dark:bg-red-950/30 dark:text-red-400">
          Failed to load insights.
        </div>
      )}

      {!isLoading && !error && (!insights || insights.length === 0) && (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border py-8">
          <Inbox className="h-8 w-8 text-muted-foreground/40" />
          <p className="text-sm text-muted-foreground">
            No insights yet. Click "Generate Insights" to analyze your data.
          </p>
        </div>
      )}

      <div className="flex min-h-0 flex-col gap-2 overflow-y-auto">
        <AnimatePresence mode="popLayout">
          {insights?.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onMarkRead={(id) => markRead.mutate(id)}
              onDismiss={(id) => dismiss.mutate(id)}
            />
          ))}
        </AnimatePresence>
      </div>
    </div>
  );
}
