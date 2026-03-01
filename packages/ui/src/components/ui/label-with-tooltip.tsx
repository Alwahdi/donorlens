'use client';

import * as React from 'react';
import { cn } from '../../lib/utils';
import { Label } from './label';
import { InfoTooltip } from './info-tooltip';

export interface LabelWithTooltipProps extends React.ComponentPropsWithoutRef<typeof Label> {
  children: React.ReactNode;
  tooltip?: React.ReactNode;
  required?: boolean;
  htmlFor?: string;
  className?: string;
}

/**
 * Label component with optional tooltip and required indicator
 * Combines label text + InfoTooltip for form field explanations
 */
export function LabelWithTooltip({
  children,
  tooltip,
  required,
  htmlFor,
  className,
  ...props
}: LabelWithTooltipProps) {
  return (
    <Label
      htmlFor={htmlFor}
      className={cn('inline-flex items-center gap-1.5', className)}
      {...props}
    >
      <span>{children}</span>
      {tooltip && <InfoTooltip content={tooltip} size="sm" />}
      {required && <span className="text-destructive">*</span>}
    </Label>
  );
}
