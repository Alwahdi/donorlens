'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { useDonorListQuery, type Donor } from '@dl/api';

export function RecentDonorsWidget() {
  const { data: donors = [], isLoading } = useDonorListQuery({ limit: 8 });

  return (
    <Card className="h-full border-border/70 shadow-none overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Recent Donors</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 overflow-y-auto max-h-[calc(100%-3rem)]">
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-8 rounded agent-shimmer" />
            ))}
          </div>
        ) : donors.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">No donors yet</div>
        ) : (
          <div className="space-y-1">
            {donors.map((d: Donor) => (
              <div
                key={d.id}
                className="flex items-center justify-between rounded-md px-2 py-1.5 text-sm hover:bg-muted/30"
              >
                <span className="truncate font-medium">
                  {d.firstName} {d.lastName}
                </span>
                <span className="text-xs text-muted-foreground shrink-0 ml-2">{d.email}</span>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
