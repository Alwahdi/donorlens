'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
  Phone,
  Mail,
  Users,
  FileText,
  CheckSquare,
  CalendarClock,
  MessageCircle,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { useInteractionListQuery, type InteractionType } from '@dl/api';

const TYPE_CONFIG: Record<
  InteractionType,
  { icon: typeof Phone; label: string; color: string }
> = {
  call: { icon: Phone, label: 'Call', color: 'text-blue-600 bg-blue-50 border-blue-200' },
  email: { icon: Mail, label: 'Email', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  meeting: { icon: Users, label: 'Meeting', color: 'text-violet-600 bg-violet-50 border-violet-200' },
  note: { icon: FileText, label: 'Note', color: 'text-slate-600 bg-slate-50 border-slate-200' },
  task: { icon: CheckSquare, label: 'Task', color: 'text-amber-600 bg-amber-50 border-amber-200' },
};

const FILTERS: { value: InteractionType | ''; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'call', label: 'Calls' },
  { value: 'email', label: 'Emails' },
  { value: 'meeting', label: 'Meetings' },
  { value: 'note', label: 'Notes' },
  { value: 'task', label: 'Tasks' },
];

interface InteractionHistoryProps {
  contactId: string;
}

export function InteractionHistory({ contactId }: InteractionHistoryProps) {
  const [typeFilter, setTypeFilter] = useState<InteractionType | ''>('');

  const { data: interactions = [], isLoading } = useInteractionListQuery(contactId, {
    limit: 100,
    ...(typeFilter ? { type: typeFilter } : {}),
  });

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <div className="h-8 w-8 rounded-full agent-shimmer shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-48 agent-shimmer rounded" />
              <div className="h-2.5 w-32 agent-shimmer rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Filter bar */}
      <div className="flex gap-1 flex-wrap">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => setTypeFilter(f.value)}
            className={cn(
              'px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors',
              typeFilter === f.value
                ? 'bg-primary text-primary-foreground'
                : 'bg-muted/50 text-muted-foreground hover:bg-muted'
            )}
          >
            {f.label}
          </button>
        ))}
      </div>

      {interactions.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
            <MessageCircle className="h-5 w-5 text-muted-foreground" />
          </div>
          <p className="text-[13px] font-medium text-foreground">No interactions yet</p>
          <p className="text-[12px] text-muted-foreground max-w-[260px]">
            Log a call, email, or meeting to track your donor relationships.
          </p>
        </div>
      ) : (
        <div className="relative">
          <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border" />

          <div className="space-y-0">
            {interactions.map((interaction) => {
              const cfg = TYPE_CONFIG[interaction.type] ?? TYPE_CONFIG.note;
              const Icon = cfg.icon;

              return (
                <div key={interaction.id} className="relative flex gap-3 py-3 first:pt-0">
                  <div
                    className={cn(
                      'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                      cfg.color
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </div>
                  <div className="flex-1 min-w-0 pt-0.5">
                    <div className="flex items-center gap-2">
                      <span className="text-[12px] font-medium text-foreground truncate">
                        {interaction.subject}
                      </span>
                    </div>
                    {interaction.description && (
                      <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2">
                        {interaction.description}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                      <span className="capitalize">{cfg.label}</span>
                      <span>·</span>
                      <span>
                        {formatDistanceToNow(new Date(interaction.occurredAt), { addSuffix: true })}
                      </span>
                      {interaction.followUpDate && (
                        <>
                          <span>·</span>
                          <span className="flex items-center gap-0.5 text-amber-600">
                            <CalendarClock className="h-3 w-3" />
                            Follow-up
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
