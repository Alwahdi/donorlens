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
  'stream-briefing',
  'impact-card',
  'campaign-progress',
  'event-calendar',
  'ai-tool-performance',
  'ai-attribution-revenue',
  'ai-feedback-summary',
  'ai-experiment-status',
  'pledges',
] as const;

export type WidgetType = (typeof WIDGET_TYPES)[number];

export type WidgetCategory = 'kpi' | 'chart' | 'list' | 'ai' | 'action';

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

export interface WidgetCatalogEntry {
  type: WidgetType;
  label: string;
  description: string;
  category: WidgetCategory;
  defaultW: number;
  defaultH: number;
  icon: string;
}

export interface SaveLayoutInput {
  widgets: WidgetInstance[];
  globalFilters: Record<string, unknown>;
}

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: 'general' | 'fundraising' | 'events' | 'analytics' | 'custom';
  widgets: WidgetInstance[];
  isBuiltIn: boolean;
}
