'use client';

import { usePledgeStatsQuery } from '@dl/api';
import { HandCoins } from 'lucide-react';
import Link from 'next/link';
import { formatCurrency } from '@/lib/format';
import { cn } from '@dl/ui/lib/utils';

export function PledgesWidget() {
  const { data: stats, isLoading } = usePledgeStatsQuery();

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center">
        <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary/30 border-t-primary" />
      </div>
    );
  }

  const fulfillmentRate = stats?.fulfillmentRate ?? 0;

  return (
    <div className="flex h-full flex-col p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <HandCoins className="h-4 w-4 text-muted-foreground" />
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted-foreground">
            Pledges
          </span>
        </div>
        <Link
          href="/dashboard/pledges"
          className="text-[11px] font-medium text-primary hover:underline"
        >
          View All
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 flex-1">
        <div>
          <p className="text-[11px] text-muted-foreground">Active Pledged</p>
          <p className="text-[16px] font-semibold tabular-nums text-foreground">
            {formatCurrency(stats?.totalPledgedActive ?? 0)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Received</p>
          <p className="text-[16px] font-semibold tabular-nums text-foreground">
            {formatCurrency(stats?.totalReceived ?? 0)}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Overdue</p>
          <p
            className={cn(
              'text-[16px] font-semibold tabular-nums',
              (stats?.overdueCount ?? 0) > 0 ? 'text-red-600 dark:text-red-400' : 'text-foreground'
            )}
          >
            {stats?.overdueCount ?? 0}
          </p>
        </div>
        <div>
          <p className="text-[11px] text-muted-foreground">Fulfillment</p>
          <p className="text-[16px] font-semibold tabular-nums text-foreground">
            {fulfillmentRate.toFixed(1)}%
          </p>
        </div>
      </div>

      <div className="mt-auto pt-3">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[10px] text-muted-foreground">Fulfillment Progress</span>
          <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
            {fulfillmentRate.toFixed(1)}%
          </span>
        </div>
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              fulfillmentRate >= 100
                ? 'bg-emerald-500'
                : fulfillmentRate > 0
                  ? 'bg-blue-500'
                  : 'bg-muted-foreground/20'
            )}
            style={{ width: `${Math.min(fulfillmentRate, 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
