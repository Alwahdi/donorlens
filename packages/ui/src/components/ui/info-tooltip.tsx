'use client';

import * as React from 'react';
import { CircleHelp } from 'lucide-react';
import { cn } from '../../lib/utils';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';

export interface InfoTooltipProps {
  content: React.ReactNode;
  side?: 'top' | 'right' | 'bottom' | 'left';
  size?: 'sm' | 'md';
  className?: string;
}

const sizeClasses = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
};

/**
 * Keyboard-accessible info icon with tooltip
 * Shows on hover and focus for accessibility
 */
export function InfoTooltip({ content, side = 'top', size = 'sm', className }: InfoTooltipProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          role="button"
          aria-label="More information"
          className={cn(
            'inline-flex items-center justify-center rounded-sm cursor-help',
            'text-muted-foreground hover:text-foreground focus:text-foreground',
            'focus:outline-none focus-visible:ring-1 focus-visible:ring-ring',
            'transition-colors',
            className
          )}
        >
          <CircleHelp className={sizeClasses[size]} />
        </span>
      </TooltipTrigger>
      <TooltipContent side={side} className="max-w-xs">
        {content}
      </TooltipContent>
    </Tooltip>
  );
}
