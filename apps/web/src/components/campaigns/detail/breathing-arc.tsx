'use client';

import { motion } from 'framer-motion';
import { formatCurrency } from '@/lib/format';
import { ARC_COLORS } from '@/lib/campaign-detail';
import type { Sentiment } from '@/lib/campaign-nlp';

const ARC_RADIUS = 85;
const ARC_LENGTH = Math.PI * ARC_RADIUS;
const ARC_PATH = `M ${100 - ARC_RADIUS} 100 A ${ARC_RADIUS} ${ARC_RADIUS} 0 0 1 ${100 + ARC_RADIUS} 100`;

export function BreathingArc({
  pct,
  raised,
  goal,
  sentiment,
}: {
  pct: number;
  raised: number;
  goal: number;
  sentiment: Sentiment;
}) {
  const clampedPct = Math.min(pct, 100);
  const offset = ARC_LENGTH - (clampedPct / 100) * ARC_LENGTH;
  const color =
    pct >= 100 ? ARC_COLORS.emerald!
      : sentiment === 'strong' ? ARC_COLORS.emerald!
      : sentiment === 'steady' ? ARC_COLORS.blue!
      : sentiment === 'concerning' ? ARC_COLORS.amber!
      : ARC_COLORS.red!;

  const tipAngle = Math.PI * (1 - clampedPct / 100);
  const tipX = 100 + ARC_RADIUS * Math.cos(tipAngle);
  const tipY = 100 - ARC_RADIUS * Math.sin(tipAngle);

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
          aria-label={`Campaign progress: ${pct.toFixed(0)}% of goal`}
        >
          <title>Campaign Progress</title>
          <path
            d={ARC_PATH}
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="text-border/30"
            strokeLinecap="round"
          />
          {clampedPct > 0 && (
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
          {clampedPct > 0 && (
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
          {clampedPct > 0 && clampedPct < 100 && (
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
          {clampedPct >= 100 && (
            <motion.circle
              cx={185}
              cy={100}
              r={4}
              fill={color}
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: 'easeInOut' }}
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
            {formatCurrency(raised)}
          </motion.span>
          {goal > 0 && (
            <motion.span
              className="text-[11px] text-muted-foreground/60 tabular-nums"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.4, delay: 0.5 }}
            >
              of {formatCurrency(goal)}
            </motion.span>
          )}
        </div>
      </div>
    </motion.div>
  );
}
