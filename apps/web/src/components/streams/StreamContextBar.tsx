'use client';

import { useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  TrendingUp,
  Mail,
  Users,
  Brain,
  Target,
  CalendarPlus,
  Gift,
  BarChart3,
  Zap,
  Heart,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import type { StreamEntityType } from '@/hooks/useStreamContext';

interface StreamContextBarProps {
  entityType: StreamEntityType;
  entityId: string;
  entityName?: string;
  className?: string;
}

interface QuickAction {
  icon: LucideIcon;
  label: string;
  prompt: string;
  color: string;
}

const ENTITY_ACTIONS: Record<string, QuickAction[]> = {
  donor: [
    {
      icon: Brain,
      label: 'Analyze',
      prompt:
        'Give me a comprehensive analysis of this donor — giving history, engagement level, retention risk, and recommended next steps.',
      color: 'text-violet-500 bg-violet-500/10 hover:bg-violet-500/15 border-violet-500/20',
    },
    {
      icon: Mail,
      label: 'Draft email',
      prompt:
        'Draft a personalized thank-you email for this donor based on their giving history and engagement.',
      color: 'text-rose-500 bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/20',
    },
    {
      icon: TrendingUp,
      label: 'Predict',
      prompt:
        "Predict this donor's likelihood of giving again and suggest the optimal ask amount and timing.",
      color: 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/20',
    },
    {
      icon: Users,
      label: 'Find similar',
      prompt:
        'Find donors similar to this one in terms of giving patterns, demographics, and interests.',
      color: 'text-blue-500 bg-blue-500/10 hover:bg-blue-500/15 border-blue-500/20',
    },
  ],
  campaign: [
    {
      icon: BarChart3,
      label: 'Performance',
      prompt:
        "Analyze this campaign's performance — conversion rate, average gift, donor demographics, and areas for improvement.",
      color: 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/20',
    },
    {
      icon: Target,
      label: 'Optimize',
      prompt:
        'Suggest optimizations for this campaign — messaging, targeting, timing, and goal adjustments.',
      color: 'text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/20',
    },
    {
      icon: Mail,
      label: 'Draft appeal',
      prompt:
        'Draft a compelling email appeal for this campaign targeting our most engaged donors.',
      color: 'text-rose-500 bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/20',
    },
    {
      icon: Zap,
      label: 'Forecast',
      prompt:
        "Forecast this campaign's projected outcomes — total raised, donor count, and completion timeline.",
      color: 'text-violet-500 bg-violet-500/10 hover:bg-violet-500/15 border-violet-500/20',
    },
  ],
  event: [
    {
      icon: Users,
      label: 'Attendance',
      prompt:
        'Analyze expected attendance for this event and suggest ways to increase registrations.',
      color: 'text-blue-500 bg-blue-500/10 hover:bg-blue-500/15 border-blue-500/20',
    },
    {
      icon: Mail,
      label: 'Invite email',
      prompt:
        'Draft an engaging invitation email for this event that highlights key benefits and creates urgency.',
      color: 'text-rose-500 bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/20',
    },
    {
      icon: Gift,
      label: 'Fundraising',
      prompt:
        'Suggest fundraising strategies for this event — ticket tiers, sponsorship packages, and add-on donations.',
      color: 'text-emerald-500 bg-emerald-500/10 hover:bg-emerald-500/15 border-emerald-500/20',
    },
    {
      icon: CalendarPlus,
      label: 'Follow-up plan',
      prompt:
        'Create a post-event follow-up plan — thank-you emails, surveys, donor conversion, and next engagement steps.',
      color: 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/15 border-amber-500/20',
    },
  ],
  pledge: [
    {
      icon: Brain,
      label: 'Analyze',
      prompt: 'Analyze this pledge — payment history, fulfillment rate, and risk of default.',
      color: 'text-violet-500 bg-violet-500/10 hover:bg-violet-500/15 border-violet-500/20',
    },
    {
      icon: Mail,
      label: 'Reminder',
      prompt:
        'Draft a friendly payment reminder for this pledge that maintains the donor relationship.',
      color: 'text-rose-500 bg-rose-500/10 hover:bg-rose-500/15 border-rose-500/20',
    },
  ],
};

export function StreamContextBar({
  entityType,
  entityId,
  entityName,
  className,
}: StreamContextBarProps) {
  const { sendAndOpen } = useStreamPanel();
  const actions = ENTITY_ACTIONS[entityType];

  const contextualActions = useMemo(() => {
    if (!actions) return [];
    return actions.map((action) => ({
      ...action,
      prompt: entityName
        ? `[Context: ${entityType} "${entityName}" (ID: ${entityId})]\n\n${action.prompt}`
        : `[Context: ${entityType} ID: ${entityId}]\n\n${action.prompt}`,
    }));
  }, [actions, entityType, entityId, entityName]);

  if (!actions || actions.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
      className={cn(
        'relative overflow-hidden rounded-lg border border-primary/[0.12] bg-gradient-to-r from-primary/[0.04] via-transparent to-transparent',
        className
      )}
    >
      <div className="flex items-center gap-3 px-4 py-2.5">
        {/* Orb */}
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-600 shadow-sm shadow-violet-500/20">
          <Sparkles className="h-3.5 w-3.5 text-white" />
        </div>

        {/* Label */}
        <div className="min-w-0 shrink-0">
          <p className="text-[12px] font-semibold text-foreground">Stream</p>
          <p className="text-[10px] text-muted-foreground">AI actions</p>
        </div>

        {/* Divider */}
        <div className="h-6 w-px shrink-0 bg-border/40" />

        {/* Actions */}
        <div className="flex flex-1 items-center gap-1.5 overflow-x-auto scrollbar-none">
          {contextualActions.map((action, i) => {
            const Icon = action.icon;
            return (
              <motion.button
                key={i}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.15, delay: i * 0.04 }}
                onClick={() => sendAndOpen(action.prompt)}
                className={cn(
                  'inline-flex shrink-0 items-center gap-1.5 rounded-md border px-2.5 py-1.5',
                  'text-[11px] font-medium transition-all duration-150',
                  action.color
                )}
              >
                <Icon className="h-3 w-3" />
                {action.label}
              </motion.button>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
