export interface DashboardStats {
  donors: {
    active: number;
    newThisMonth: number;
    trendPct: number;
  };
  revenue: {
    total: number;
    thisMonth: number;
    lastMonth: number;
    trendPct: number;
  };
  campaigns: {
    active: number;
  };
  events: {
    upcoming: number;
  };
  charts: {
    monthlyRevenue: { date: string; amount: number }[];
    campaignBreakdown: { name: string; value: number }[];
    donorSegments: { segment: string; donors: number; amount: number }[];
  };
}
