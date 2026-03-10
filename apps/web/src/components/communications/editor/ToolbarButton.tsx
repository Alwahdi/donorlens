'use client';

import { Button } from '@dl/ui/components/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';

interface ToolbarButtonProps {
  onClick: () => void;
  isActive?: boolean;
  disabled?: boolean;
  tooltip: string;
  shortcut?: string;
  children: React.ReactNode;
  className?: string;
}

export function ToolbarButton({
  onClick,
  isActive,
  disabled,
  tooltip,
  shortcut,
  children,
  className,
}: ToolbarButtonProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant={isActive ? 'secondary' : 'ghost'}
          size="icon"
          onClick={onClick}
          disabled={disabled}
          className={cn('h-7 w-7', isActive && 'bg-muted', className)}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={5}>
        <span>{tooltip}</span>
        {shortcut && (
          <kbd className="ml-1.5 inline-flex items-center rounded border border-border/60 bg-muted px-1 py-0.5 text-[10px] font-mono text-muted-foreground">
            {shortcut}
          </kbd>
        )}
      </TooltipContent>
    </Tooltip>
  );
}
