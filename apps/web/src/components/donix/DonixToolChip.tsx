'use client';

import { Check, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ToolCall } from '@/hooks/useDonixChat';

const TOOL_LABELS: Record<string, string> = {
  search_contacts: 'Searching donors',
  get_contact_details: 'Loading contact',
  create_contact: 'Creating contact',
  get_donation_stats: 'Fetching stats',
  search_campaigns: 'Searching campaigns',
  get_donor_insights: 'Analyzing donor',
  segment_contacts: 'Building segment',
  draft_personalized_email: 'Drafting email',
};

interface DonixToolChipProps {
  toolCall: ToolCall;
}

export function DonixToolChip({ toolCall }: DonixToolChipProps) {
  const label = TOOL_LABELS[toolCall.name] ?? toolCall.label ?? toolCall.name;
  const isDone = toolCall.status === 'done';

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium',
        'border transition-all duration-300',
        isDone
          ? 'border-primary/20 bg-primary/5 text-primary'
          : 'border-primary/30 bg-primary/10 text-primary'
      )}
    >
      {isDone ? (
        <Check className="h-3 w-3 shrink-0" />
      ) : (
        <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
          <Loader2 className="h-3 w-3 animate-spin" />
        </span>
      )}
      <span
        className={cn(
          'relative overflow-hidden',
          !isDone &&
            'animate-gradient-shift bg-gradient-to-r from-primary via-primary/60 to-primary bg-clip-text text-transparent'
        )}
      >
        {label}
      </span>
    </div>
  );
}
