'use client';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { Badge } from '@dl/ui/components/ui/badge';
import { cn } from '@dl/ui/lib/utils';
import { type CampaignStatus, STATUS_CONFIG } from '@/lib/campaign-detail';
import { Play, Pause, CheckCircle2, RotateCcw, ChevronDown } from 'lucide-react';

const STATUS_TRANSITIONS: Record<
  CampaignStatus,
  { status: CampaignStatus; label: string; icon: React.ElementType; confirm?: string }[]
> = {
  draft: [{ status: 'active', label: 'Launch Campaign', icon: Play }],
  active: [
    { status: 'paused', label: 'Pause Campaign', icon: Pause },
    { status: 'completed', label: 'Mark Complete', icon: CheckCircle2 },
  ],
  paused: [
    { status: 'active', label: 'Resume Campaign', icon: Play },
    { status: 'completed', label: 'Mark Complete', icon: CheckCircle2 },
  ],
  completed: [{ status: 'draft', label: 'Revert to Draft', icon: RotateCcw }],
};

export function StatusChanger({
  status,
  onChangeStatus,
  loading,
  stripeReady,
}: {
  status: CampaignStatus;
  onChangeStatus: (s: CampaignStatus) => void;
  loading: boolean;
  stripeReady: boolean;
}) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  const transitions = STATUS_TRANSITIONS[status] ?? [];

  if (transitions.length === 0) {
    return (
      <Badge variant="outline" className={cn('text-[11px] font-medium border', cfg.badge)}>
        <span className={cn('h-1.5 w-1.5 rounded-full mr-1.5', cfg.dot)} />
        {cfg.label}
      </Badge>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          disabled={loading}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-medium transition-all',
            cfg.badge,
            'hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-50'
          )}
        >
          <span className={cn('h-1.5 w-1.5 rounded-full', cfg.dot)} />
          {cfg.label}
          <ChevronDown className="h-3 w-3" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-48">
        {transitions.map((t) => {
          const Icon = t.icon;
          const needsStripe = t.status === 'active' && !stripeReady;
          return (
            <DropdownMenuItem
              key={t.status}
              disabled={needsStripe}
              onClick={() => {
                if (t.confirm && !window.confirm(t.confirm)) return;
                onChangeStatus(t.status);
              }}
            >
              <Icon className={cn(
                'h-3.5 w-3.5 mr-2',
                t.status === 'active' ? 'text-emerald-500'
                  : t.status === 'completed' ? 'text-sky-500'
                  : t.status === 'paused' ? 'text-amber-500'
                  : 'text-muted-foreground'
              )} />
              {t.label}
            </DropdownMenuItem>
          );
        })}
        {!stripeReady && transitions.some((t) => t.status === 'active') && (
          <>
            <DropdownMenuSeparator />
            <div className="px-2 py-1.5 text-[11px] text-muted-foreground">
              Set up Stripe in Settings to launch
            </div>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
