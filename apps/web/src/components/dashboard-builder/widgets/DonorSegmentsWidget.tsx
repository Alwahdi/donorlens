'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { BarChart } from '@dl/ui/components/ui/chart';
import { useDashboardStatsQuery } from '@dl/api';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';

export function DonorSegmentsWidget() {
  const { dateRange } = useDashboardFilter();
  const { data: stats, isLoading } = useDashboardStatsQuery(dateRange);

  return (
    <Card className="h-full border-border/70 shadow-none">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Donor Segments</CardTitle>
      </CardHeader>
      <CardContent className="pt-0">
        {isLoading ? (
          <div className="h-48 rounded-md bg-muted/30 animate-pulse" />
        ) : (
          <BarChart
            data={stats?.charts.donorSegments ?? []}
            xAxisKey="segment"
            bars={[
              { dataKey: 'donors', name: 'Donors', color: 'hsl(213 65% 55%)' },
              { dataKey: 'amount', name: 'Amount ($)', color: 'hsl(200 70% 52%)' },
            ]}
            height={200}
            showGrid
            showLegend
            layout="vertical"
            formatter={(value: number) => Intl.NumberFormat('en-US').format(value)}
          />
        )}
      </CardContent>
    </Card>
  );
}
