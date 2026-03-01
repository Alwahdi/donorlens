'use client';

import { Suspense, lazy, type ComponentType } from 'react';
import type { WidgetType } from '@dl/api';
import { WidgetSkeleton } from './widgets/WidgetSkeleton';
import { KpiWidget } from './widgets/KpiWidget';

const RevenueTrendWidget = lazy(() =>
  import('./widgets/RevenueTrendWidget').then((m) => ({ default: m.RevenueTrendWidget }))
);
const CampaignPerformanceWidget = lazy(() =>
  import('./widgets/CampaignPerformanceWidget').then((m) => ({ default: m.CampaignPerformanceWidget }))
);
const DonorSegmentsWidget = lazy(() =>
  import('./widgets/DonorSegmentsWidget').then((m) => ({ default: m.DonorSegmentsWidget }))
);
const RecentDonationsWidget = lazy(() =>
  import('./widgets/RecentDonationsWidget').then((m) => ({ default: m.RecentDonationsWidget }))
);
const RecentDonorsWidget = lazy(() =>
  import('./widgets/RecentDonorsWidget').then((m) => ({ default: m.RecentDonorsWidget }))
);
const InsightFeedWidget = lazy(() =>
  import('./widgets/InsightFeedWidget').then((m) => ({ default: m.InsightFeedWidget }))
);
const DonixBriefingWidget = lazy(() =>
  import('./widgets/DonixBriefingWidget').then((m) => ({ default: m.DonixBriefingWidget }))
);
const ImpactCardWidget = lazy(() =>
  import('./widgets/ImpactCardWidget').then((m) => ({ default: m.ImpactCardWidget }))
);
const QuickActionsWidget = lazy(() =>
  import('./widgets/QuickActionsWidget').then((m) => ({ default: m.QuickActionsWidget }))
);
const CampaignProgressWidget = lazy(() =>
  import('./widgets/CampaignProgressWidget').then((m) => ({ default: m.CampaignProgressWidget }))
);
const EventCalendarWidget = lazy(() =>
  import('./widgets/EventCalendarWidget').then((m) => ({ default: m.EventCalendarWidget }))
);

const WIDGET_MAP: Record<WidgetType, ComponentType<any>> = {
  'kpi-revenue': () => <KpiWidget type="kpi-revenue" />,
  'kpi-donors': () => <KpiWidget type="kpi-donors" />,
  'kpi-campaigns': () => <KpiWidget type="kpi-campaigns" />,
  'kpi-events': () => <KpiWidget type="kpi-events" />,
  'chart-revenue-trend': RevenueTrendWidget,
  'chart-campaign-performance': CampaignPerformanceWidget,
  'chart-donor-segments': DonorSegmentsWidget,
  'list-recent-donations': RecentDonationsWidget,
  'list-recent-donors': RecentDonorsWidget,
  'insight-feed': InsightFeedWidget,
  'donix-briefing': DonixBriefingWidget,
  'impact-card': ImpactCardWidget,
  'quick-actions': QuickActionsWidget,
  'campaign-progress': CampaignProgressWidget,
  'event-calendar': EventCalendarWidget,
};

export function WidgetRenderer({ type }: { type: WidgetType }) {
  const Component = WIDGET_MAP[type];
  if (!Component) return <WidgetSkeleton />;

  return (
    <Suspense fallback={<WidgetSkeleton />}>
      <Component />
    </Suspense>
  );
}
