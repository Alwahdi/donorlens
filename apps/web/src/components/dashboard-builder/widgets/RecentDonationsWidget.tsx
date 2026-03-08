'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { formatCurrency, formatRelativeDate } from '@/lib/format';
import { useDonations, type Donation } from '@/hooks/use-donations';

export function RecentDonationsWidget() {
  const { donations: allDonations, isLoading } = useDonations();
  const donations = allDonations.slice(0, 10);

  return (
    <Card className="h-full border-border/70 shadow-none overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Recent Donations</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 overflow-y-auto max-h-[calc(100%-3rem)]">
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full agent-shimmer" />
                  <div className="space-y-1">
                    <div className="h-3 w-24 agent-shimmer rounded" />
                    <div className="h-2.5 w-16 agent-shimmer rounded" />
                  </div>
                </div>
                <div className="h-3 w-14 agent-shimmer rounded" />
              </div>
            ))}
          </div>
        ) : donations.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">
            No donations yet
          </div>
        ) : (
          <div className="space-y-3">
            {donations.map((d: Donation) => (
              <div key={d.id} className="flex items-center justify-between">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-medium text-white shrink-0"
                    style={{ backgroundColor: d.avatarColor }}
                  >
                    {d.initials}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{d.donorName}</p>
                    <p className="text-xs text-muted-foreground">
                      {formatRelativeDate(d.date || d.createdAt)}
                    </p>
                  </div>
                </div>
                <span className="text-sm font-semibold tabular-nums shrink-0">
                  {formatCurrency(d.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
