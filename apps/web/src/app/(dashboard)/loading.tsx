'use client';

import { AgentShimmer, AgentProgress } from '@/components/ui/agent-loader';

export default function DashboardLoading() {
  return (
    <div className="flex min-h-screen">
      {/* Sidebar skeleton */}
      <div className="hidden lg:flex w-[220px] flex-col border-r border-border/40 bg-sidebar-background/50">
        <div className="p-4 space-y-4">
          <AgentShimmer className="h-7 w-28 rounded-lg" />
          <div className="space-y-1.5">
            {Array.from({ length: 8 }).map((_, i) => (
              <AgentShimmer
                key={i}
                className="h-8 w-full rounded-md"
                style={{ animationDelay: `${i * 80}ms` }}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 p-6 space-y-6">
        <AgentProgress className="max-w-[240px]" />
        <AgentShimmer className="h-7 w-48 rounded-md" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 agent-materialize-stagger">
          {Array.from({ length: 4 }).map((_, i) => (
            <AgentShimmer key={i} className="h-24 rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 agent-materialize-stagger">
          <AgentShimmer className="h-64 rounded-lg" />
          <AgentShimmer className="h-64 rounded-lg" />
        </div>
      </div>
    </div>
  );
}
