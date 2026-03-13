'use client';

import { HelpCircle } from 'lucide-react';
import Link from 'next/link';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@dl/ui/components/ui/tooltip';

interface HelpTooltipProps {
  text: string;
  articleSlug?: string;
  className?: string;
}

export function HelpTooltip({ text, articleSlug, className }: HelpTooltipProps) {
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            className={`inline-flex items-center text-muted-foreground hover:text-foreground transition-colors ${className ?? ''}`}
          >
            <HelpCircle className="h-3.5 w-3.5" />
          </button>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-xs">
          <p className="text-sm">{text}</p>
          {articleSlug && (
            <Link
              href={`/dashboard/help/kb/${articleSlug}`}
              className="text-xs text-primary hover:underline mt-1 block"
            >
              Learn more
            </Link>
          )}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
