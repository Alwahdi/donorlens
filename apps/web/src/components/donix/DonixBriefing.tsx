'use client';

import { useState, useCallback, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  ListChecks,
  Lightbulb,
  Mail,
  TrendingUp,
  Search,
  Brain,
  Users,
  Zap,
  ArrowRight,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { useDonix } from '@/providers/DonixProvider';
import { useCurrentUser } from '@/hooks/useAuth';
import { useTaskListQuery, useInsightUnreadCountQuery } from '@dl/api';
import { SuggestionCard } from './SuggestionCard';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const QUICK_PROMPTS = [
  'Who are my top donors?',
  'Draft a fundraising email',
  'Show donation trends',
  'Find at-risk donors',
];

export function DonixBriefing() {
  const { sendAndOpen, openPanel } = useDonix();
  const { data: user } = useCurrentUser();
  const [askText, setAskText] = useState('');
  const [focusedPrompt, setFocusedPrompt] = useState<number | null>(null);

  const { data: openTasks } = useTaskListQuery({ status: 'open' });
  const { data: unreadInsightCount = 0 } = useInsightUnreadCountQuery();

  const openTaskCount = openTasks?.length ?? 0;
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const handleAskSubmit = useCallback(() => {
    const text = askText.trim();
    if (!text) return;
    setAskText('');
    sendAndOpen(text);
  }, [askText, sendAndOpen]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleAskSubmit();
      }
    },
    [handleAskSubmit]
  );

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Greeting row */}
      <motion.div variants={itemVariants} className="flex items-center gap-3">
        <div className="relative">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500/20 via-primary/10 to-blue-500/20 ring-1 ring-primary/10">
            <Sparkles className="h-5 w-5 text-violet-500" />
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-background">
            <span className="text-[7px] font-bold text-white">AI</span>
          </div>
        </div>
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Here's what Donix has for you today
          </p>
        </div>
      </motion.div>

      {/* Ask bar — the primary interaction point */}
      <motion.div variants={itemVariants}>
        <div
          className={cn(
            'group relative overflow-hidden rounded-xl border border-border/60 bg-background',
            'transition-all duration-200 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10',
            'shadow-sm hover:shadow-md'
          )}
        >
          {/* Gradient accent line */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent opacity-0 transition-opacity group-focus-within:opacity-100" />

          <div className="flex items-center gap-3 px-4 py-3">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-violet-600 shadow-sm shadow-violet-500/20">
              <Sparkles className="h-3.5 w-3.5 text-white" />
            </div>
            <input
              type="text"
              placeholder="Ask Donix anything..."
              value={askText}
              onChange={(e) => setAskText(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/50"
            />
            {askText.trim() ? (
              <button
                onClick={handleAskSubmit}
                className="flex h-7 items-center gap-1 rounded-md bg-primary px-3 text-[12px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Ask
                <ArrowRight className="h-3 w-3" />
              </button>
            ) : (
              <kbd className="hidden shrink-0 rounded border border-border/60 bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground sm:inline-block">
                Enter
              </kbd>
            )}
          </div>

          {/* Quick prompt pills */}
          <div className="flex gap-1.5 overflow-x-auto border-t border-border/30 px-4 py-2 scrollbar-none">
            {QUICK_PROMPTS.map((prompt, i) => (
              <button
                key={prompt}
                onClick={() => sendAndOpen(prompt)}
                onMouseEnter={() => setFocusedPrompt(i)}
                onMouseLeave={() => setFocusedPrompt(null)}
                className={cn(
                  'shrink-0 rounded-full border border-border/40 px-2.5 py-1 text-[11px] font-medium',
                  'text-muted-foreground transition-all duration-150',
                  'hover:border-primary/30 hover:bg-primary/5 hover:text-foreground',
                  focusedPrompt === i && 'border-primary/30 bg-primary/5 text-foreground'
                )}
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>
      </motion.div>

      {/* Suggestion cards */}
      <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2">
        <SuggestionCard
          icon={ListChecks}
          title="Review overdue tasks"
          description={
            openTaskCount > 0
              ? `You have ${openTaskCount} open task${openTaskCount !== 1 ? 's' : ''} to review`
              : 'Check the status of your tasks'
          }
          badge={openTaskCount > 0 ? openTaskCount : undefined}
          onClick={() => sendAndOpen('Show me my overdue tasks and help me prioritize them')}
          iconColor="text-teal-500"
        />
        <SuggestionCard
          icon={Lightbulb}
          title="Check new AI insights"
          description={
            unreadInsightCount > 0
              ? `${unreadInsightCount} unread insight${unreadInsightCount !== 1 ? 's' : ''} waiting for you`
              : 'See what Donix has discovered'
          }
          badge={unreadInsightCount > 0 ? unreadInsightCount : undefined}
          onClick={() => sendAndOpen('Show me my latest AI insights and recommendations')}
          iconColor="text-amber-500"
        />
        <SuggestionCard
          icon={Mail}
          title="Draft email to lapsed donors"
          description="Let AI write a re-engagement email"
          onClick={() =>
            sendAndOpen('Draft a re-engagement email for donors who haven\'t given in 90+ days')
          }
          iconColor="text-rose-500"
        />
        <SuggestionCard
          icon={TrendingUp}
          title="Show donation trends"
          description="Analyze this month's fundraising performance"
          onClick={() => sendAndOpen('Show me donation trends this month compared to last month')}
          iconColor="text-blue-500"
        />
      </motion.div>
    </motion.div>
  );
}
