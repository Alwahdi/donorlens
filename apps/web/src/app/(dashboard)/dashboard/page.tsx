'use client';

import dynamic from 'next/dynamic';

const DashboardBuilder = dynamic(
  () =>
    import('@/components/dashboard-builder/DashboardBuilder').then(
      (mod) => mod.DashboardBuilder
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex-1 p-6 space-y-6 animate-pulse">
        <div className="h-8 w-48 bg-gray-200 rounded" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 bg-gray-200 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="h-64 bg-gray-200 rounded-lg" />
          <div className="h-64 bg-gray-200 rounded-lg" />
        </div>
      </div>
    ),
  }
);

export default function DashboardPage() {
  return <DashboardBuilder />;
}
