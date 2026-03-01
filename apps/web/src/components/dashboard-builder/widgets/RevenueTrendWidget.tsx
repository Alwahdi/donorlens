'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { AreaChart } from '@dl/ui/components/ui/chart';
import { useDashboardStatsQuery } from '@dl/api';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';

export function RevenueTrendWidget() {
  const { dateRange } = useDashboardFilter();
  const { data: stats, isLoading } = useDashboardStatsQuery(dateRange);

  return (
    <Card className="h-full border-border/70 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Donation Trend</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="h-48 rounded-md bg-muted/30 animate-pulse" />
        ) : (
          <AreaChart
            data={
              stats?.charts.monthlyRevenue.map((r) => ({
                date: r.date,
                Donations: r.amount,
              })) ?? []
            }
            xAxisKey="date"
            areas={[{ dataKey: 'Donations', name: 'Donations', color: 'hsl(213 65% 55%)' }]}
            height={180}
            showGrid
            showLegend
            formatter={(value: number) => `$${Intl.NumberFormat('en-US').format(value)}`}
          />
        )}
      </CardContent>
    </Card>
  );
}
