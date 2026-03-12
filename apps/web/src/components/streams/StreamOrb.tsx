'use client';

import { usePathname } from 'next/navigation';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { StreamButton } from './StreamButton';
import { StreamPanelInner } from './StreamPanel';

/**
 * Stream orchestrator — renders orb + panel.
 * Chat state is owned by StreamPanelProvider so other components (e.g. StreamBriefing)
 * can send messages without the panel being mounted.
 * Hidden on /donix since that page IS the full-screen chat.
 */
export function StreamOrb() {
  const { chat } = useStreamPanel();
  const pathname = usePathname();

  if (pathname?.startsWith('/donix')) return null;

  return (
    <>
      <StreamButton isStreaming={chat.isStreaming} hasActivity={!!chat.conversationId} />
      <StreamPanelInner chat={chat} />
    </>
  );
}
