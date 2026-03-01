'use client';

import { cn } from '@/lib/utils';
import type { LucideIcon } from 'lucide-react';

interface SuggestionCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  onClick: () => void;
  badge?: number;
  iconColor?: string;
}

export function SuggestionCard({
  icon: Icon,
  title,
  description,
  onClick,
  badge,
  iconColor = 'text-primary',
}: SuggestionCardProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'group flex items-start gap-3 rounded-lg p-3.5 text-left',
        'transition-colors duration-150',
        'hover:bg-accent'
      )}
    >
      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', iconColor)} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="text-[13px] font-semibold text-foreground">{title}</p>
          {badge != null && badge > 0 && (
            <span className="text-[11px] font-semibold tabular-nums text-primary">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-0.5 text-[12px] leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
    </button>
  );
}
