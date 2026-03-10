'use client';

import dynamic from 'next/dynamic';
import { DailyBriefing } from '@/components/ai/DailyBriefing';

const DashboardBuilder = dynamic(
  () =>
    import('@/components/dashboard-builder/DashboardBuilder').then((mod) => mod.DashboardBuilder),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 p-6 space-y-6">
        <div className="h-8 w-48 agent-shimmer rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 agent-shimmer rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 agent-shimmer rounded-lg" />
          <div className="h-64 agent-shimmer rounded-lg" />
        </div>
      </div>
    ),
  }
);

export default function DashboardPage() {
  return (
    <div className="flex-1 flex flex-col min-h-0">
      <div className="px-6 pt-6 pb-0">
        <DailyBriefing />
      </div>
      <DashboardBuilder />
    </div>
  );
}
