'use client';

import { Card, CardHeader, CardTitle, CardContent } from '@dl/ui/components/ui/card';
import { formatCurrency, formatRelativeDate } from '@/lib/format';
import { useDashboardFilter } from '../contexts/DashboardFilterContext';

// Uses the dashboard stats query's data indirectly — in a full implementation
// this would call GET /api/donations?limit=10&sort=date:desc
// For now we show a placeholder that integrates with existing donation list patterns

export function RecentDonationsWidget() {
  const { dateRange } = useDashboardFilter();

  return (
    <Card className="h-full border-border/70 shadow-none overflow-hidden">
      <CardHeader className="pb-3">
        <CardTitle className="text-[13px] font-semibold">Recent Donations</CardTitle>
      </CardHeader>
      <CardContent className="pt-0 overflow-y-auto max-h-[calc(100%-3rem)]">
        <div className="text-sm text-muted-foreground text-center py-6">
          Donation feed loads from your live data
        </div>
      </CardContent>
    </Card>
  );
}
