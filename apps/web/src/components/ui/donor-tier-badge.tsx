'use client';

import { motion } from 'framer-motion';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@dl/ui/components/ui';
import { cn } from '@dl/ui/lib/utils';
import { getDonorTier } from '@/lib/gamification';
import { formatCurrency } from '@/lib/format';

interface DonorTierBadgeProps {
  totalGiven: number;
  className?: string;
}

export function DonorTierBadge({ totalGiven, className }: DonorTierBadgeProps) {
  const tier = getDonorTier(totalGiven);

  const tooltipText = tier.nextThreshold
    ? `${tier.emoji} ${tier.label}: ${formatCurrency(tier.threshold)}–${formatCurrency(tier.nextThreshold - 1)} total given`
    : `${tier.emoji} ${tier.label}: ${formatCurrency(tier.threshold)}+ total given`;

  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <motion.span
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={cn(
              'inline-flex cursor-default items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none',
              tier.colorClass,
              className
            )}
          >
            <span>{tier.emoji}</span>
            <span>{tier.label}</span>
          </motion.span>
        </TooltipTrigger>
        <TooltipContent side="top">{tooltipText}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
