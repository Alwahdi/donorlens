'use client';

import * as React from 'react';
import { Button } from './button';
import { Tooltip, TooltipContent, TooltipTrigger } from './tooltip';
import { cn } from '../../lib/utils';

interface IconButtonProps extends React.ComponentPropsWithoutRef<typeof Button> {
  icon: React.ReactNode;
  tooltip: string; // Required - TypeScript enforced
  tooltipSide?: 'top' | 'right' | 'bottom' | 'left';
}

const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, tooltip, tooltipSide = 'top', className, size = 'icon', ...props }, ref) => {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <Button ref={ref} size={size} className={cn(className)} aria-label={tooltip} {...props}>
            {icon}
          </Button>
        </TooltipTrigger>
        <TooltipContent side={tooltipSide}>{tooltip}</TooltipContent>
      </Tooltip>
    );
  }
);
IconButton.displayName = 'IconButton';

export { IconButton };
export type { IconButtonProps };
