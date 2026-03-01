'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { DonutChart } from '@dl/ui/components/ui/chart';
import { useDashboardStatsQuery } from '@dl/api';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';

export function CampaignPerformanceWidget() {
  const { dateRange } = useDashboardFilter();
  const { data: stats, isLoading } = useDashboardStatsQuery(dateRange);

  return (
    <Card className="h-full border-border/70 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Campaign Performance</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="h-48 rounded-md bg-muted/30 animate-pulse" />
        ) : (
          <DonutChart
            data={stats?.charts.campaignBreakdown ?? []}
            height={180}
            showLegend
            formatter={(value: number) => `$${Intl.NumberFormat('en-US').format(value)}`}
          />
        )}
      </CardContent>
    </Card>
  );
}
