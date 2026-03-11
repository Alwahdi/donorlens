'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@dl/ui/components/ui/button';
import { Badge } from '@dl/ui/components/ui/badge';
import { ExternalLink, Sparkles } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';
import { getInitials, getAvatarColor } from '@/lib/avatar';
import { type Donor } from '@dl/api';
import { analyzeDonor, TIER_CONFIG } from '@/lib/donor-nlp';
import { SidePanel } from '@/components/ui/side-panel';

const STATUS_CFG: Record<string, { label: string; dot: string; bg: string }> = {
  active: {
    label: 'Active',
    dot: 'bg-emerald-500',
    bg: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
  },
  lapsed: {
    label: 'Lapsed',
    dot: 'bg-amber-500',
    bg: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
  },
  prospect: {
    label: 'Prospect',
    dot: 'bg-sky-500',
    bg: 'bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20',
  },
  inactive: {
    label: 'Inactive',
    dot: 'bg-slate-400',
    bg: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
};

const SENTIMENT_COLORS: Record<string, string> = {
  positive: 'bg-emerald-500',
  warning: 'bg-amber-500',
  critical: 'bg-red-500',
  neutral: 'bg-muted-foreground',
};

interface DonorProfilePanelProps {
  donor: Donor | null;
  open: boolean;
  onClose: () => void;
}

export function DonorProfilePanel({ donor, open, onClose }: DonorProfilePanelProps) {
  const router = useRouter();

  const fullName = donor
    ? `${donor.firstName ?? ''} ${donor.lastName ?? ''}`.trim() || (donor.email ?? 'Unknown')
    : '';
  const cfg = (donor ? STATUS_CFG[donor.donorStatus] : undefined) ?? STATUS_CFG['prospect'];

  const analysis = useMemo(() => {
    if (!donor) return null;
    return analyzeDonor(donor);
  }, [donor]);

  const tierCfg = analysis ? TIER_CONFIG[analysis.tier] : null;

  if (!donor) return null;

  const { report } = analysis ?? {};

  return (
    <SidePanel open={open} onClose={onClose} width={340} showToggle>
      {/* Profile header */}
      <div className="flex flex-col items-center pt-7 pb-4 px-6 shrink-0 border-b border-border/40">
        <div
          className={cn(
            'flex h-[68px] w-[68px] items-center justify-center rounded-2xl text-xl font-bold ring-2 ring-border/40 ring-offset-2 ring-offset-background',
            getAvatarColor(fullName)
          )}
        >
          {getInitials(donor.firstName ?? '', donor.lastName ?? '')}
        </div>
        <p className="mt-3 text-[15px] font-semibold text-center leading-tight">{fullName}</p>
        <div className="flex items-center gap-1.5 mt-2">
          <Badge variant="outline" className={cn('text-[10px] font-medium border', cfg?.bg)}>
            <span className={cn('h-1.5 w-1.5 rounded-full mr-1', cfg?.dot)} />
            {cfg?.label}
          </Badge>
          {tierCfg && (
            <Badge
              variant="outline"
              className={cn('text-[10px] font-medium border', tierCfg.badge)}
            >
              <span className={cn('h-1.5 w-1.5 rounded-full mr-1', tierCfg.dot)} />
              {tierCfg.label}
            </Badge>
          )}
        </div>
        <div className="mt-3 flex items-baseline gap-1.5">
          <span className="text-2xl font-bold tabular-nums tracking-tight">
            {formatCurrency(Number(donor.totalGiven ?? 0))}
          </span>
          <span className="text-xs text-muted-foreground">
            / {donor.totalGifts ?? 0} {(donor.totalGifts ?? 0) === 1 ? 'gift' : 'gifts'}
          </span>
        </div>
        {donor.lastGiftDate && (
          <p className="text-[11px] text-muted-foreground mt-0.5">
            Last gift {formatDate(donor.lastGiftDate)}
          </p>
        )}
      </div>

      {/* AI Report */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {report && (
          <div className="px-5 py-4 space-y-4">
            <div>
              <div className="flex items-center gap-1.5 mb-2.5">
                <div className="flex h-5 w-5 items-center justify-center rounded-md bg-primary/10">
                  <Sparkles className="h-3 w-3 text-primary" />
                </div>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
                  Donix Summary
                </span>
              </div>
              <p className="text-[13px] leading-[1.65] text-foreground/80">{report.summary}</p>
            </div>

            {report.sections.map((section, i) => (
              <div key={i}>
                <div className="flex items-center gap-1.5 mb-1">
                  <span
                    className={cn(
                      'h-1.5 w-1.5 rounded-full',
                      SENTIMENT_COLORS[section.sentiment] ?? 'bg-muted-foreground'
                    )}
                  />
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                    {section.label}
                  </span>
                </div>
                <p className="text-[12.5px] leading-[1.65] text-foreground/70">
                  {section.narrative}
                </p>
              </div>
            ))}

            {report.outlook && (
              <div className="rounded-lg bg-primary/5 border border-primary/10 px-3.5 py-2.5">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-primary mb-1">
                  Outlook
                </p>
                <p className="text-[12.5px] leading-[1.6] text-foreground/80">{report.outlook}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="px-5 py-4 pb-16 shrink-0 border-t border-border/40">
        <Button
          className="w-full gap-2 rounded-xl"
          size="sm"
          onClick={() => router.push(`/dashboard/donors/${donor.id}`)}
        >
          <ExternalLink className="h-3.5 w-3.5" />
          View Full Profile
        </Button>
      </div>
    </SidePanel>
  );
}
