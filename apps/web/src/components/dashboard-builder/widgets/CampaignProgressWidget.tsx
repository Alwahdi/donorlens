'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { useCampaignListQuery, type Campaign } from '@dl/api';
import { formatCurrency } from '@/lib/format';

export function CampaignProgressWidget() {
  const { data: campaigns = [], isLoading } = useCampaignListQuery({ status: 'active', limit: 6 });

  return (
    <Card className="h-full border-border/70 shadow-none overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Campaign Progress</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 overflow-y-auto max-h-[calc(100%-3rem)]">
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <div key={i} className="h-10 rounded agent-shimmer" />
            ))}
          </div>
        ) : campaigns.length === 0 ? (
          <div className="text-sm text-muted-foreground text-center py-6">No active campaigns</div>
        ) : (
          <div className="space-y-3">
            {campaigns.map((c: Campaign) => {
              const pct =
                c.goalAmount > 0 ? Math.min(100, (c.raisedAmount / c.goalAmount) * 100) : 0;
              return (
                <div key={c.id}>
                  <div className="flex items-center justify-between text-sm mb-1">
                    <span className="truncate font-medium">{c.name}</span>
                    <span className="text-xs text-muted-foreground shrink-0 ml-2">
                      {formatCurrency(c.raisedAmount)} / {formatCurrency(c.goalAmount)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-muted/50">
                    <div
                      className="h-1.5 rounded-full bg-primary transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
