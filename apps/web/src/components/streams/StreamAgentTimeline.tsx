'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Search,
  Database,
  Brain,
  Mail,
  Users,
  BarChart3,
  Sparkles,
  ChevronDown,
  Filter,
  FileText,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { AgentDots } from '@/components/ui/agent-loader';
import type { ToolCall } from '@/hooks/useStreamChat';

interface StreamAgentTimelineProps {
  toolCalls: ToolCall[];
  isStreaming: boolean;
}

const TOOL_META: Record<
  string,
  { icon: typeof Search; label: string; verb: string; color: string }
> = {
  search_contacts: {
    icon: Search,
    label: 'Search donors',
    verb: 'Searching donor database',
    color: 'text-blue-500',
  },
  get_contact_details: {
    icon: Users,
    label: 'Load contact',
    verb: 'Loading contact profile',
    color: 'text-violet-500',
  },
  create_contact: {
    icon: Users,
    label: 'Create contact',
    verb: 'Creating new contact record',
    color: 'text-emerald-500',
  },
  get_donation_stats: {
    icon: BarChart3,
    label: 'Fetch stats',
    verb: 'Querying donation analytics',
    color: 'text-amber-500',
  },
  search_campaigns: {
    icon: Search,
    label: 'Search campaigns',
    verb: 'Searching active campaigns',
    color: 'text-blue-500',
  },
  update_contact: {
    icon: Users,
    label: 'Update contact',
    verb: 'Updating contact record',
    color: 'text-indigo-500',
  },
  get_campaign_details: {
    icon: BarChart3,
    label: 'Campaign details',
    verb: 'Loading campaign details',
    color: 'text-amber-500',
  },
  segment_contacts: {
    icon: Filter,
    label: 'Build segment',
    verb: 'Building donor segment',
    color: 'text-teal-500',
  },
  create_segment: {
    icon: Filter,
    label: 'Save segment',
    verb: 'Saving segment for reuse',
    color: 'text-teal-500',
  },
  create_donation: {
    icon: Database,
    label: 'Record donation',
    verb: 'Recording new donation',
    color: 'text-emerald-500',
  },
  draft_email: {
    icon: Mail,
    label: 'Draft email',
    verb: 'Composing email draft',
    color: 'text-rose-500',
  },
  draft_personalized_email: {
    icon: Mail,
    label: 'Draft email',
    verb: 'Composing personalized email',
    color: 'text-rose-500',
  },
  confirm_send_email: {
    icon: Mail,
    label: 'Send email',
    verb: 'Sending email',
    color: 'text-rose-500',
  },
  search_events: {
    icon: Search,
    label: 'Search events',
    verb: 'Searching events',
    color: 'text-orange-500',
  },
  create_task: {
    icon: FileText,
    label: 'Create task',
    verb: 'Creating new task',
    color: 'text-teal-500',
  },
  get_stats: {
    icon: BarChart3,
    label: 'Fetch stats',
    verb: 'Querying statistics',
    color: 'text-amber-500',
  },
  analyze_campaign: {
    icon: Zap,
    label: 'Analyze campaign',
    verb: 'Running campaign intelligence',
    color: 'text-violet-500',
  },
  get_donor_insights: {
    icon: Brain,
    label: 'Donor insights',
    verb: 'Analyzing donor patterns',
    color: 'text-violet-500',
  },
  log_interaction: {
    icon: FileText,
    label: 'Log interaction',
    verb: 'Recording interaction',
    color: 'text-teal-500',
  },
};

const DEFAULT_META = {
  icon: Sparkles,
  label: 'Processing',
  verb: 'Working on it',
  color: 'text-primary',
};

export function StreamAgentTimeline({ toolCalls, isStreaming }: StreamAgentTimelineProps) {
  const [expanded, setExpanded] = useState(true);

  if (toolCalls.length === 0) return null;

  const allDone = toolCalls.every((tc) => tc.status === 'done');
  const completedCount = toolCalls.filter((tc) => tc.status === 'done').length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className={cn(
        'w-full overflow-hidden rounded-lg border bg-muted/20 transition-colors duration-500',
        allDone ? 'border-emerald-500/20' : 'border-border/40'
      )}
    >
      {/* Header */}
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-2 px-3 py-2 text-left transition-colors hover:bg-muted/30"
      >
        {!allDone ? (
          <span className="relative flex h-4 w-4 items-center justify-center">
            <span className="absolute h-4 w-4 animate-ping rounded-full bg-primary/20" />
            <AgentDots size="sm" />
          </span>
        ) : (
          <div className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500/15">
            <Check className="h-2.5 w-2.5 text-emerald-600 dark:text-emerald-400" />
          </div>
        )}
        <span className="flex-1 text-[11px] font-medium text-foreground">
          {allDone ? (
            <>
              Completed {toolCalls.length} step{toolCalls.length !== 1 ? 's' : ''}
            </>
          ) : (
            <>
              Working{' '}
              <span className="tabular-nums text-muted-foreground">
                ({completedCount}/{toolCalls.length})
              </span>
            </>
          )}
        </span>
        <ChevronDown
          className={cn(
            'h-3 w-3 text-muted-foreground transition-transform duration-200',
            expanded && 'rotate-180'
          )}
        />
      </button>

      {/* Timeline */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <div className="border-t border-border/30 px-3 py-2">
              <div className="relative space-y-0">
                {/* Vertical line */}
                <div className="absolute left-[7px] top-2 bottom-2 w-px bg-border/40" />

                {toolCalls.map((tc, i) => {
                  const meta = TOOL_META[tc.name] ?? DEFAULT_META;
                  const Icon = meta.icon;
                  const isDone = tc.status === 'done';
                  const isLast = i === toolCalls.length - 1;

                  return (
                    <motion.div
                      key={tc.id}
                      initial={{ opacity: 0, x: -4 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.15, delay: i * 0.05 }}
                      className="relative flex items-start gap-2.5 py-1.5"
                    >
                      {/* Node */}
                      <div
                        className={cn(
                          'relative z-10 mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border',
                          isDone
                            ? 'border-emerald-500/30 bg-emerald-500/10'
                            : 'border-primary/30 bg-primary/10'
                        )}
                      >
                        {isDone ? (
                          <Check className="h-2 w-2 text-emerald-600 dark:text-emerald-400" />
                        ) : (
                          <AgentDots size="sm" />
                        )}
                      </div>

                      {/* Content */}
                      <div className="min-w-0 flex-1 pb-0.5">
                        <div className="flex items-center gap-1.5">
                          <Icon className={cn('h-3 w-3 shrink-0', meta.color)} />
                          <span
                            className={cn(
                              'text-[11px] font-medium',
                              isDone ? 'text-muted-foreground' : 'text-foreground'
                            )}
                          >
                            {meta.verb}
                          </span>
                        </div>
                        {isDone && tc.result != null && formatToolResult(tc.result) && (
                          <p className="mt-0.5 text-[10px] leading-snug text-muted-foreground/70">
                            {formatToolResult(tc.result)}
                          </p>
                        )}
                      </div>
                    </motion.div>
                  );
                })}

                {/* Thinking node */}
                {isStreaming && !allDone && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="relative flex items-start gap-2.5 py-1.5"
                  >
                    <div className="relative z-10 mt-0.5 flex h-[15px] w-[15px] shrink-0 items-center justify-center rounded-full border border-primary/20 bg-primary/5">
                      <Brain className="h-2 w-2 text-primary/60" />
                    </div>
                    <span className="text-[11px] text-muted-foreground/60">Reasoning...</span>
                  </motion.div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function formatToolResult(result: unknown): string {
  if (typeof result === 'string') return result;
  if (typeof result === 'number') return String(result);
  if (result && typeof result === 'object') {
    const r = result as Record<string, unknown>;
    if ('sentiment' in r && 'pct' in r)
      return `${String(r.sentiment)} · ${Number(r.pct).toFixed(0)}% of goal`;
    if ('count' in r) return `Found ${r.count} results`;
    if ('totalDonations' in r) return `$${Number(r.totalDonations).toLocaleString()} total`;
    if ('message' in r) return r.message as string;
    if ('sent' in r) return `Sent to ${r.to}`;
    if ('created' in r && 'donationId' in r)
      return `$${Number(r.amount).toLocaleString()} recorded`;
    if (Array.isArray(result)) return `${result.length} items`;
  }
  return '';
}
