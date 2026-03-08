'use client';

import { AgentLoader } from '@/components/ui/agent-loader';

export default function Loading() {
  return (
    <AgentLoader
      variant="full"
      phrases={[
        'Initializing workspace...',
        'Connecting to your data...',
        'Almost ready...',
      ]}
    />
  );
}
