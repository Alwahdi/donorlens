'use client';

import { useState } from 'react';
import { ChevronRight, DollarSign, Sparkles } from 'lucide-react';
import { formatCurrency, formatDate } from '@/lib/format';
import type { FeedEntry } from '@/lib/campaign-detail';

export function DonationFeed({ entries }: { entries: FeedEntry[] }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? entries : entries.slice(0, 12);
  const hasMore = entries.length > 12;
  const donationCount = entries.filter((e) => e.kind === 'donation').length;

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 py-8">
        <DollarSign className="h-8 w-8 text-muted-foreground/30" />
        <p className="text-[13px] text-muted-foreground">No donations yet</p>
      </div>
    );
  }

  return (
    <div className="space-y-0.5">
      {visible.map((entry, i) => {
        if (entry.kind === 'time-group') {
          return (
            <div key={`tg-${i}`} className="pt-3 pb-1.5 first:pt-0">
              <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-muted-foreground/60">
                {entry.label}
              </span>
            </div>
          );
        }
        if (entry.kind === 'milestone') {
          return (
            <div
              key={`ms-${i}`}
              className="flex items-center gap-2.5 py-2 px-2 rounded-md bg-primary/[0.04] border border-primary/10"
            >
              <div className="h-5 w-5 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                <Sparkles className="h-3 w-3 text-primary" />
              </div>
              <span className="text-[12px] font-medium text-foreground">{entry.label}</span>
              <span className="ml-auto text-[10px] text-muted-foreground tabular-nums">
                {formatDate(entry.date)}
              </span>
            </div>
          );
        }
        const d = entry.donation;
        return (
          <div
            key={d.id}
            className="flex items-center gap-2.5 py-1.5 px-2 rounded-md hover:bg-muted/40 transition-colors"
          >
            <div
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${d.avatarColor ?? 'bg-muted text-muted-foreground'}`}
            >
              {d.initials ?? '?'}
            </div>
            <div className="flex-1 min-w-0">
              <span className="text-[12px] font-medium text-foreground truncate block">
                {d.donorName}
              </span>
            </div>
            <span className="text-[12px] font-semibold tabular-nums text-foreground shrink-0">
              +{formatCurrency(d.amount)}
            </span>
            <span className="text-[10px] text-muted-foreground/60 tabular-nums shrink-0 w-14 text-right">
              {formatCurrency(entry.runningTotal)}
            </span>
          </div>
        );
      })}
      {hasMore && !showAll && (
        <button
          onClick={() => setShowAll(true)}
          className="flex items-center gap-1 pt-2 px-2 text-[12px] text-primary hover:underline"
        >
          Show all {donationCount} donations
          <ChevronRight className="h-3 w-3" />
        </button>
      )}
    </div>
  );
}
