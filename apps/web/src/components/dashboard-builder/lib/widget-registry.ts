import type { WidgetCatalogEntry, WidgetInstance } from '@dl/api';

export const WIDGET_CATALOG: WidgetCatalogEntry[] = [
  { type: 'kpi-revenue', label: 'Revenue KPI', description: 'Monthly revenue with trend', category: 'kpi', defaultW: 3, defaultH: 1, icon: 'DollarSign' },
  { type: 'kpi-donors', label: 'Donors KPI', description: 'Active donor count with trend', category: 'kpi', defaultW: 3, defaultH: 1, icon: 'Users' },
  { type: 'kpi-campaigns', label: 'Campaigns KPI', description: 'Active campaign count', category: 'kpi', defaultW: 3, defaultH: 1, icon: 'TrendingUp' },
  { type: 'kpi-events', label: 'Events KPI', description: 'Upcoming event count', category: 'kpi', defaultW: 3, defaultH: 1, icon: 'Calendar' },
  { type: 'chart-revenue-trend', label: 'Revenue Trend', description: 'Monthly donation trend chart', category: 'chart', defaultW: 6, defaultH: 3, icon: 'AreaChart' },
  { type: 'chart-campaign-performance', label: 'Campaign Performance', description: 'Campaign breakdown donut chart', category: 'chart', defaultW: 6, defaultH: 3, icon: 'PieChart' },
  { type: 'chart-donor-segments', label: 'Donor Segments', description: 'Donor segment breakdown', category: 'chart', defaultW: 12, defaultH: 3, icon: 'BarChart3' },
  { type: 'list-recent-donations', label: 'Recent Donations', description: 'Latest donation transactions', category: 'list', defaultW: 6, defaultH: 3, icon: 'List' },
  { type: 'list-recent-donors', label: 'Recent Donors', description: 'Recently added donors', category: 'list', defaultW: 6, defaultH: 3, icon: 'Users' },
  { type: 'insight-feed', label: 'AI Insights', description: 'AI-generated insights feed', category: 'ai', defaultW: 12, defaultH: 2, icon: 'Sparkles' },
  { type: 'donix-briefing', label: 'Donix Briefing', description: 'AI assistant greeting & suggestions', category: 'ai', defaultW: 12, defaultH: 2, icon: 'Bot' },
  { type: 'impact-card', label: 'Impact Card', description: 'Monthly impact translation', category: 'kpi', defaultW: 12, defaultH: 1, icon: 'Heart' },
  { type: 'quick-actions', label: 'Quick Actions', description: 'Shortcut buttons to common tasks', category: 'action', defaultW: 12, defaultH: 1, icon: 'Zap' },
  { type: 'campaign-progress', label: 'Campaign Progress', description: 'Active campaign progress bars', category: 'chart', defaultW: 6, defaultH: 3, icon: 'Target' },
  { type: 'event-calendar', label: 'Upcoming Events', description: 'List of upcoming events', category: 'list', defaultW: 6, defaultH: 3, icon: 'CalendarDays' },
];

export const DEFAULT_WIDGETS: WidgetInstance[] = [
  { id: 'default-donix', type: 'donix-briefing', x: 0, y: 0, w: 12, h: 2 },
  { id: 'default-insights', type: 'insight-feed', x: 0, y: 2, w: 12, h: 2 },
  { id: 'default-kpi-revenue', type: 'kpi-revenue', x: 0, y: 4, w: 3, h: 1 },
  { id: 'default-kpi-donors', type: 'kpi-donors', x: 3, y: 4, w: 3, h: 1 },
  { id: 'default-kpi-campaigns', type: 'kpi-campaigns', x: 6, y: 4, w: 3, h: 1 },
  { id: 'default-kpi-events', type: 'kpi-events', x: 9, y: 4, w: 3, h: 1 },
  { id: 'default-impact', type: 'impact-card', x: 0, y: 5, w: 12, h: 1 },
  { id: 'default-chart-trend', type: 'chart-revenue-trend', x: 0, y: 6, w: 6, h: 3 },
  { id: 'default-chart-campaign', type: 'chart-campaign-performance', x: 6, y: 6, w: 6, h: 3 },
  { id: 'default-chart-segments', type: 'chart-donor-segments', x: 0, y: 9, w: 12, h: 3 },
  { id: 'default-quick-actions', type: 'quick-actions', x: 0, y: 12, w: 12, h: 1 },
];

export function getCatalogEntry(type: string): WidgetCatalogEntry | undefined {
  return WIDGET_CATALOG.find((e) => e.type === type);
}
