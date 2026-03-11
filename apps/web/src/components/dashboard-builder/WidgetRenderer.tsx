'use client';

import { Suspense, lazy, type ComponentType } from 'react';
import type { WidgetType } from '@dl/api';
import { WidgetSkeleton } from './widgets/WidgetSkeleton';
import { KpiWidget } from './widgets/KpiWidget';
import { ErrorBoundary } from '../ui/error-boundary';

const RevenueTrendWidget = lazy(() =>
  import('./widgets/RevenueTrendWidget').then((m) => ({ default: m.RevenueTrendWidget }))
);
const CampaignPerformanceWidget = lazy(() =>
  import('./widgets/CampaignPerformanceWidget').then((m) => ({
    default: m.CampaignPerformanceWidget,
  }))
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
const StreamBriefingWidget = lazy(() =>
  import('./widgets/StreamBriefingWidget').then((m) => ({ default: m.StreamBriefingWidget }))
);
const ImpactCardWidget = lazy(() =>
  import('./widgets/ImpactCardWidget').then((m) => ({ default: m.ImpactCardWidget }))
);
const CampaignProgressWidget = lazy(() =>
  import('./widgets/CampaignProgressWidget').then((m) => ({ default: m.CampaignProgressWidget }))
);
const EventCalendarWidget = lazy(() =>
  import('./widgets/EventCalendarWidget').then((m) => ({ default: m.EventCalendarWidget }))
);
const AIToolPerformanceWidget = lazy(() =>
  import('./widgets/AIToolPerformanceWidget').then((m) => ({ default: m.AIToolPerformanceWidget }))
);
const AIAttributionRevenueWidget = lazy(() =>
  import('./widgets/AIAttributionRevenueWidget').then((m) => ({
    default: m.AIAttributionRevenueWidget,
  }))
);
const AIFeedbackSummaryWidget = lazy(() =>
  import('./widgets/AIFeedbackSummaryWidget').then((m) => ({ default: m.AIFeedbackSummaryWidget }))
);
const AIExperimentStatusWidget = lazy(() =>
  import('./widgets/AIExperimentStatusWidget').then((m) => ({
    default: m.AIExperimentStatusWidget,
  }))
);
const PledgesWidget = lazy(() =>
  import('./widgets/PledgesWidget').then((m) => ({ default: m.PledgesWidget }))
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
  'stream-briefing': StreamBriefingWidget,
  'impact-card': ImpactCardWidget,
  'campaign-progress': CampaignProgressWidget,
  'event-calendar': EventCalendarWidget,
  'ai-tool-performance': AIToolPerformanceWidget,
  'ai-attribution-revenue': AIAttributionRevenueWidget,
  'ai-feedback-summary': AIFeedbackSummaryWidget,
  'ai-experiment-status': AIExperimentStatusWidget,
  pledges: PledgesWidget,
};

export function WidgetRenderer({ type }: { type: WidgetType }) {
  const Component = WIDGET_MAP[type];
  if (!Component) return <WidgetSkeleton />;

  return (
    <ErrorBoundary compact>
      <Suspense fallback={<WidgetSkeleton />}>
        <Component />
      </Suspense>
    </ErrorBoundary>
  );
}
