'use client';

import { cn } from '@dl/ui/lib/utils';
import { Users, Eye, MousePointerClick, Ban, MailX, CheckCheck, XCircle } from 'lucide-react';
import type { EmailCampaignStats } from '@dl/api';

interface StatItemProps {
  label: string;
  value: number;
  rate?: number;
  icon: React.ElementType;
  color: string;
  barColor: string;
}

function StatItem({ label, value, rate, icon: Icon, color, barColor }: StatItemProps) {
  return (
    <div className="rounded-lg border border-border/60 bg-card p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className={cn('flex h-7 w-7 items-center justify-center rounded-md', color)}>
          <Icon className="h-3.5 w-3.5" />
        </div>
        <span className="text-[11px] font-medium text-muted-foreground">{label}</span>
      </div>
      <p className="text-[22px] font-bold tabular-nums text-foreground">{value.toLocaleString()}</p>
      {rate !== undefined && (
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">Rate</span>
            <span className="font-medium tabular-nums text-foreground">{rate.toFixed(1)}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-muted">
            <div
              className={cn('h-full rounded-full transition-all', barColor)}
              style={{ width: `${Math.min(rate, 100)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function CampaignStatsDisplay({ stats }: { stats: EmailCampaignStats }) {
  const deliveredRate =
    stats.sentCount > 0 ? (stats.deliveredCount / stats.sentCount) * 100 : 0;
  const failedRate =
    stats.sentCount > 0 ? (stats.failedCount / stats.sentCount) * 100 : 0;

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
      <StatItem
        label="Sent"
        value={stats.sentCount}
        icon={Users}
        color="bg-blue-500/10 text-blue-600"
        barColor="bg-blue-500"
      />
      <StatItem
        label="Delivered"
        value={stats.deliveredCount}
        rate={deliveredRate}
        icon={CheckCheck}
        color="bg-teal-500/10 text-teal-600"
        barColor="bg-teal-500"
      />
      <StatItem
        label="Opened"
        value={stats.openCount}
        rate={stats.openRate}
        icon={Eye}
        color="bg-emerald-500/10 text-emerald-600"
        barColor="bg-emerald-500"
      />
      <StatItem
        label="Clicked"
        value={stats.clickCount}
        rate={stats.clickRate}
        icon={MousePointerClick}
        color="bg-violet-500/10 text-violet-600"
        barColor="bg-violet-500"
      />
      <StatItem
        label="Bounced"
        value={stats.bounceCount}
        rate={stats.bounceRate}
        icon={Ban}
        color="bg-red-500/10 text-red-600"
        barColor="bg-red-500"
      />
      <StatItem
        label="Failed"
        value={stats.failedCount}
        rate={failedRate}
        icon={XCircle}
        color="bg-orange-500/10 text-orange-600"
        barColor="bg-orange-500"
      />
      <StatItem
        label="Unsubscribed"
        value={stats.unsubscribeCount}
        icon={MailX}
        color="bg-amber-500/10 text-amber-600"
        barColor="bg-amber-500"
      />
    </div>
  );
}
