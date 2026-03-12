'use client';

import { AlertTriangle, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface QuotaWarningBannerProps {
  message: string;
  onDismiss: () => void;
}

function isCritical(message: string): boolean {
  const match = message.match(/(\d+)%/);
  return match ? parseInt(match[1], 10) >= 90 : false;
}

export function QuotaWarningBanner({ message, onDismiss }: QuotaWarningBannerProps) {
  const critical = isCritical(message);

  return (
    <div
      role="alert"
      className={cn(
        'flex items-center gap-2 px-3 py-1.5 text-[12px] shrink-0',
        critical
          ? 'bg-red-500/10 border-b border-red-500/30 text-red-700 dark:text-red-400'
          : 'bg-amber-500/10 border-b border-amber-500/30 text-amber-700 dark:text-amber-400'
      )}
    >
      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
      <span className="flex-1 truncate">{message}</span>
      <button
        onClick={onDismiss}
        aria-label="Dismiss warning"
        className={cn(
          'flex h-5 w-5 shrink-0 items-center justify-center rounded transition-colors',
          critical
            ? 'hover:bg-red-500/20 text-red-600 dark:text-red-400'
            : 'hover:bg-amber-500/20 text-amber-600 dark:text-amber-400'
        )}
      >
        <X className="h-3 w-3" />
      </button>
    </div>
  );
}
