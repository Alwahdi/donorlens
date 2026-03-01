'use client';

import { useDonix } from '@/providers/DonixProvider';
import { DonixButton } from './DonixButton';
import { DonixPanelInner } from './DonixPanel';

/**
 * Donix orchestrator — renders orb + panel.
 * Chat state is owned by DonixProvider so other components (e.g. DonixBriefing)
 * can send messages without the panel being mounted.
 */
export function Donix() {
  const { chat } = useDonix();

  return (
    <>
      <DonixButton isStreaming={chat.isStreaming} hasActivity={!!chat.conversationId} />
      <DonixPanelInner chat={chat} />
    </>
  );
}
