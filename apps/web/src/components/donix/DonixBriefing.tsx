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

export function DonixBriefing() {
  const { sendAndOpen, openPanel } = useDonix();
  const { data: user } = useCurrentUser();
  const [askText, setAskText] = useState('');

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
        <Sparkles className="h-5 w-5 shrink-0 text-violet-500" />
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            {getGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-muted-foreground">
            Here's what Donix has for you today
          </p>
        </div>
      </motion.div>

      {/* Ask bar */}
      <motion.div variants={itemVariants}>
        <div
          className={cn(
            'flex items-center gap-2.5 rounded-xl bg-muted/40 px-4 py-2.5',
            'transition-colors focus-within:bg-muted/60'
          )}
        >
          <Search className="h-4 w-4 shrink-0 text-muted-foreground/50" />
          <input
            type="text"
            placeholder="Ask Donix anything..."
            value={askText}
            onChange={(e) => setAskText(e.target.value)}
            onKeyDown={handleKeyDown}
            className="flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground/50"
          />
          {askText.trim() && (
            <button
              onClick={handleAskSubmit}
              className="shrink-0 rounded-lg px-3 py-1 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              Ask
            </button>
          )}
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
