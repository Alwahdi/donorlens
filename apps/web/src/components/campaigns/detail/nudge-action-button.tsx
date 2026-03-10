'use client';

import { ChevronRight } from 'lucide-react';
import type { NudgeAction } from '@/lib/campaign-detail';

export function NudgeActionButton({
  action,
  sendAndOpen,
  onEdit,
  onShare,
  onNavigate,
}: {
  action: NudgeAction;
  sendAndOpen: (msg: string) => void;
  onEdit: () => void;
  onShare: () => void;
  onNavigate: (href: string) => void;
}) {
  const handleClick = () => {
    switch (action.type) {
      case 'stream':
        sendAndOpen(action.prompt);
        break;
      case 'navigate':
        onNavigate(action.href);
        break;
      case 'edit':
        onEdit();
        break;
      case 'share':
        onShare();
        break;
    }
  };

  return (
    <button
      onClick={handleClick}
      className="ml-1.5 inline-flex items-center gap-px text-[12px] font-medium text-primary hover:text-primary/80 transition-colors"
    >
      {action.label}
      <ChevronRight className="h-3 w-3" />
    </button>
  );
}
