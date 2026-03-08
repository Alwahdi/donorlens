'use client';

import { AgentShimmer, AgentProgress } from '@/components/ui/agent-loader';

export function WidgetSkeleton() {
  return (
    <div className="flex h-full w-full flex-col items-center justify-center gap-3 rounded-lg border border-border/40 bg-muted/20 p-4">
      <AgentShimmer className="h-3 w-20 rounded" />
      <AgentProgress className="max-w-[100px]" />
    </div>
  );
}
