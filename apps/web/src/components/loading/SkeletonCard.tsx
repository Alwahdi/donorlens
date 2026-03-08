'use client';

import { AgentShimmer } from '@/components/ui/agent-loader';

interface SkeletonCardProps {
  count?: number;
}

export function SkeletonCard({ count = 1 }: SkeletonCardProps) {
  return (
    <>
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="bg-card border border-border rounded-lg p-6 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex-1 space-y-2">
              <AgentShimmer className="h-6 w-3/5 rounded" />
              <AgentShimmer className="h-4 w-2/5 rounded" />
            </div>
            <AgentShimmer className="h-10 w-10 rounded-full" />
          </div>
          <div className="space-y-2">
            <AgentShimmer className="h-4 w-full rounded" />
            <AgentShimmer className="h-4 w-4/5 rounded" />
          </div>
          <div className="flex gap-2 mt-4">
            <AgentShimmer className="h-8 w-20 rounded-md" />
            <AgentShimmer className="h-8 w-20 rounded-md" />
          </div>
        </div>
      ))}
    </>
  );
}

export function SkeletonTable({ rows = 5 }: { rows?: number }) {
  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <div className="bg-muted/30 p-4">
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <AgentShimmer key={i} className="h-5 w-4/5 rounded" />
          ))}
        </div>
      </div>
      <div className="divide-y divide-border">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="p-4">
            <div className="grid grid-cols-4 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <AgentShimmer
                  key={i}
                  className="h-5 rounded"
                  style={{ animationDelay: `${(index * 4 + i) * 40}ms` }}
                />
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonForm() {
  return (
    <div className="space-y-6">
      {Array.from({ length: 3 }).map((_, i) => (
        <div key={i} className="space-y-2">
          <AgentShimmer className="h-4 w-24 rounded" />
          <AgentShimmer className={`rounded-md ${i === 2 ? 'h-24' : 'h-10'}`} />
        </div>
      ))}
      <AgentShimmer className="h-11 w-28 rounded-md" />
    </div>
  );
}

export function SkeletonText({ lines = 3 }: { lines?: number }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }).map((_, i) => (
        <AgentShimmer
          key={i}
          className="h-4 rounded"
          style={{
            width: `${75 + Math.sin(i * 1.8) * 20}%`,
            animationDelay: `${i * 60}ms`,
          }}
        />
      ))}
    </div>
  );
}
