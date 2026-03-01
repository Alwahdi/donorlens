export const WIDGET_TYPES = [
  'kpi-revenue',
  'kpi-donors',
  'kpi-campaigns',
  'kpi-events',
  'chart-revenue-trend',
  'chart-campaign-performance',
  'chart-donor-segments',
  'list-recent-donations',
  'list-recent-donors',
  'insight-feed',
  'donix-briefing',
  'impact-card',
  'quick-actions',
  'campaign-progress',
  'event-calendar',
] as const;

export type WidgetType = (typeof WIDGET_TYPES)[number];

export interface WidgetInstance {
  id: string;
  type: WidgetType;
  x: number;
  y: number;
  w: number;
  h: number;
  config?: Record<string, unknown>;
}

export interface DashboardLayout {
  id: string;
  userId: string;
  organizationId: string;
  name: string;
  widgets: WidgetInstance[];
  globalFilters: Record<string, unknown>;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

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

export const DEFAULT_LAYOUT = {
  widgets: DEFAULT_WIDGETS,
  globalFilters: {},
  isDefault: true,
};
