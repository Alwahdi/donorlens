'use client';

import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { StreamButton } from './StreamButton';
import { StreamPanelInner } from './StreamPanel';

/**
 * Stream orchestrator — renders orb + panel.
 * Chat state is owned by StreamPanelProvider so other components (e.g. StreamBriefing)
 * can send messages without the panel being mounted.
 */
export function StreamOrb() {
  const { chat } = useStreamPanel();

  return (
    <>
      <StreamButton isStreaming={chat.isStreaming} hasActivity={!!chat.conversationId} />
      <StreamPanelInner chat={chat} />
    </>
  );
}
