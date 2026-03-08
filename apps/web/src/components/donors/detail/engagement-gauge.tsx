'use client';

import { motion } from 'framer-motion';
import { cn } from '@dl/ui/lib/utils';
import { TIER_CONFIG, type DonorTier } from '@/lib/donor-nlp';

const ARC_RADIUS = 85;
const ARC_LENGTH = Math.PI * ARC_RADIUS;
const ARC_PATH = `M ${100 - ARC_RADIUS} 100 A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${100 + ARC_RADIUS} 100`;

const SCORE_COLORS: Record<string, string> = {
  high: '#10b981',
  mid: '#f59e0b',
  low: '#ef4444',
};

export function EngagementGauge({
  score,
  tier,
  rfmLabel,
}: {
  score: number;
  tier: DonorTier;
  rfmLabel: string;
}) {
  const clamped = Math.min(score, 100);
  const offset = ARC_LENGTH - (clamped / 100) * ARC_LENGTH;
  const color = clamped >= 70 ? SCORE_COLORS.high! : clamped >= 40 ? SCORE_COLORS.mid! : SCORE_COLORS.low!;

  const tipAngle = Math.PI * (1 - clamped / 100);
  const tipX = 100 + ARC_RADIUS * Math.cos(tipAngle);
  const tipY = 100 - ARC_RADIUS * Math.sin(tipAngle);

  const tierCfg = TIER_CONFIG[tier];

  return (
    <motion.div
      className="flex flex-col items-center py-4"
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
    >
      <div className="relative">
        <svg
          width="200"
          height="115"
          viewBox="-10 -5 220 115"
          className="overflow-visible"
          role="img"
          aria-label={`Engagement score: ${score}/100`}
        >
          <title>Engagement Score</title>
          <path
            d={ARC_PATH}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-border/30"
            strokeLinecap="round"
          />
          {clamped > 0 && (
            <motion.path
              d={ARC_PATH}
              fill="none"
              stroke={color}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={ARC_LENGTH}
              strokeDashoffset={offset}
              opacity={0.15}
              style={{ filter: 'blur(6px)' }}
              animate={{ opacity: [0.1, 0.25, 0.1] }}
              transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
            />
          )}
          {clamped > 0 && (
            <motion.path
              d={ARC_PATH}
              fill="none"
              stroke={color}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ARC_LENGTH}
              initial={{ strokeDashoffset: ARC_LENGTH }}
              animate={{ strokeDashoffset: offset }}
              transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1], delay: 0.2 }}
            />
          )}
          {clamped > 0 && clamped < 100 && (
            <motion.circle
              cx={tipX}
              cy={tipY}
              r={3}
              fill={color}
              initial={{ opacity: 0 }}
              animate={{ opacity: [0.6, 1, 0.6], r: [2.5, 3.5, 2.5] }}
              transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut', delay: 1.5 }}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-end pb-1">
          <motion.span
            className="text-[26px] font-semibold tracking-tight tabular-nums text-foreground"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            {score}
          </motion.span>
          <motion.span
            className="text-[11px] text-muted-foreground/60 tabular-nums"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: 0.5 }}
          >
            / 100
          </motion.span>
        </div>
      </div>
      <div className="flex items-center gap-2 mt-1">
        <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-medium', tierCfg.badge)}>
          <span className={cn('h-1.5 w-1.5 rounded-full', tierCfg.dot)} />
          {tierCfg.label}
        </span>
        <span className="text-[10px] tabular-nums text-muted-foreground/50">RFM {rfmLabel}</span>
      </div>
    </motion.div>
  );
}
