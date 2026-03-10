'use client';

import type { AgentStatus } from '@/types/stream';

interface AgentProgressProps {
  status: AgentStatus;
}

export function AgentProgress({ status }: AgentProgressProps) {
  if (status.status === 'completed') return null;

  const progress = Math.min((status.step / status.maxSteps) * 100, 100);

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-muted-foreground">
      <div className="relative h-1 w-16 overflow-hidden rounded-full bg-muted">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-primary transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
      <span>
        {status.status === 'executing' && `Step ${status.step} of ${status.maxSteps}`}
        {status.status === 'paused' && 'Waiting for your response'}
      </span>
      {status.reasoning && (
        <span className="truncate text-muted-foreground/60">— {status.reasoning}</span>
      )}
    </div>
  );
}
