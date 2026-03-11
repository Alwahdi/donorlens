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
  'pledges',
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

// ─── Built-in Templates ─────────────────────────────────────────────────────

export interface DashboardTemplate {
  id: string;
  name: string;
  description: string;
  category: 'general' | 'fundraising' | 'events' | 'analytics' | 'custom';
  widgets: WidgetInstance[];
  isBuiltIn: boolean;
}

export const TEMPLATE_EXECUTIVE: WidgetInstance[] = [
  { id: 'kpi-rev', type: 'kpi-revenue', x: 0, y: 0, w: 3, h: 1 },
  { id: 'kpi-don', type: 'kpi-donors', x: 3, y: 0, w: 3, h: 1 },
  { id: 'kpi-cam', type: 'kpi-campaigns', x: 6, y: 0, w: 3, h: 1 },
  { id: 'kpi-evt', type: 'kpi-events', x: 9, y: 0, w: 3, h: 1 },
  { id: 'impact', type: 'impact-card', x: 0, y: 1, w: 12, h: 1 },
  { id: 'trend', type: 'chart-revenue-trend', x: 0, y: 2, w: 6, h: 3 },
  { id: 'camp-perf', type: 'chart-campaign-performance', x: 6, y: 2, w: 6, h: 3 },
  { id: 'segments', type: 'chart-donor-segments', x: 0, y: 5, w: 12, h: 3 },
];

export const TEMPLATE_FUNDRAISING: WidgetInstance[] = [
  { id: 'kpi-rev', type: 'kpi-revenue', x: 0, y: 0, w: 6, h: 1 },
  { id: 'kpi-don', type: 'kpi-donors', x: 6, y: 0, w: 6, h: 1 },
  { id: 'trend', type: 'chart-revenue-trend', x: 0, y: 1, w: 12, h: 3 },
  { id: 'donations', type: 'list-recent-donations', x: 0, y: 4, w: 6, h: 3 },
  { id: 'camp-prog', type: 'campaign-progress', x: 6, y: 4, w: 6, h: 3 },
  { id: 'segments', type: 'chart-donor-segments', x: 0, y: 7, w: 12, h: 3 },
];

export const TEMPLATE_EVENTS: WidgetInstance[] = [
  { id: 'kpi-evt', type: 'kpi-events', x: 0, y: 0, w: 4, h: 1 },
  { id: 'kpi-cam', type: 'kpi-campaigns', x: 4, y: 0, w: 4, h: 1 },
  { id: 'kpi-don', type: 'kpi-donors', x: 8, y: 0, w: 4, h: 1 },
  { id: 'calendar', type: 'event-calendar', x: 0, y: 1, w: 6, h: 3 },
  { id: 'camp-prog', type: 'campaign-progress', x: 6, y: 1, w: 6, h: 3 },
  { id: 'donations', type: 'list-recent-donations', x: 0, y: 4, w: 6, h: 3 },
  { id: 'donors', type: 'list-recent-donors', x: 6, y: 4, w: 6, h: 3 },
];

export const TEMPLATE_COMPACT: WidgetInstance[] = [
  { id: 'kpi-rev', type: 'kpi-revenue', x: 0, y: 0, w: 3, h: 1 },
  { id: 'kpi-don', type: 'kpi-donors', x: 3, y: 0, w: 3, h: 1 },
  { id: 'kpi-cam', type: 'kpi-campaigns', x: 6, y: 0, w: 3, h: 1 },
  { id: 'kpi-evt', type: 'kpi-events', x: 9, y: 0, w: 3, h: 1 },
  { id: 'donations', type: 'list-recent-donations', x: 0, y: 1, w: 6, h: 3 },
  { id: 'donors', type: 'list-recent-donors', x: 6, y: 1, w: 6, h: 3 },
];

export const TEMPLATE_AI_FIRST: WidgetInstance[] = [
  { id: 'briefing', type: 'stream-briefing', x: 0, y: 0, w: 12, h: 3 },
  { id: 'insights', type: 'insight-feed', x: 0, y: 3, w: 12, h: 3 },
  { id: 'kpi-rev', type: 'kpi-revenue', x: 0, y: 6, w: 3, h: 1 },
  { id: 'kpi-don', type: 'kpi-donors', x: 3, y: 6, w: 3, h: 1 },
  { id: 'kpi-cam', type: 'kpi-campaigns', x: 6, y: 6, w: 3, h: 1 },
  { id: 'kpi-evt', type: 'kpi-events', x: 9, y: 6, w: 3, h: 1 },
  { id: 'trend', type: 'chart-revenue-trend', x: 0, y: 7, w: 12, h: 3 },
];

export const BUILT_IN_TEMPLATES: DashboardTemplate[] = [
  {
    id: 'executive',
    name: 'Executive Overview',
    description: 'KPIs, charts, and segment analysis at a glance',
    category: 'general',
    widgets: TEMPLATE_EXECUTIVE,
    isBuiltIn: true,
  },
  {
    id: 'fundraising',
    name: 'Fundraising Focus',
    description: 'Revenue trends, recent donations, and campaign progress',
    category: 'fundraising',
    widgets: TEMPLATE_FUNDRAISING,
    isBuiltIn: true,
  },
  {
    id: 'events',
    name: 'Events & Campaigns',
    description: 'Event calendar, campaigns, donors, and donations',
    category: 'events',
    widgets: TEMPLATE_EVENTS,
    isBuiltIn: true,
  },
  {
    id: 'compact',
    name: 'Compact',
    description: 'Minimal layout with KPIs and recent activity',
    category: 'general',
    widgets: TEMPLATE_COMPACT,
    isBuiltIn: true,
  },
  {
    id: 'ai-first',
    name: 'AI-First',
    description: 'Stream briefing and AI insights front and center',
    category: 'analytics',
    widgets: TEMPLATE_AI_FIRST,
    isBuiltIn: true,
  },
];

export const DEFAULT_WIDGETS: WidgetInstance[] = TEMPLATE_EXECUTIVE;

export const DEFAULT_LAYOUT = {
  widgets: DEFAULT_WIDGETS,
  globalFilters: {},
  isDefault: true,
};
