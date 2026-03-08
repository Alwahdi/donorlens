'use client';

import { AgentShimmer, AgentProgress } from '@/components/ui/agent-loader';

export default function AdminLoading() {
  return (
    <div className="flex min-h-screen">
      {/* Admin sidebar skeleton */}
      <div className="hidden lg:flex w-64 flex-col border-r border-border/40 bg-sidebar-background/50">
        <div className="p-4 space-y-4">
          <AgentShimmer className="h-7 w-32 rounded-lg" />
          <div className="space-y-1.5">
            {Array.from({ length: 10 }).map((_, i) => (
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
        <AgentShimmer className="h-7 w-52 rounded-md" />
        <AgentShimmer className="h-64 rounded-lg" />
        <AgentShimmer className="h-48 rounded-lg" />
      </div>
    </div>
  );
}
