// ─── Donor Tier System ────────────────────────────────────────────────────────

export interface DonorTier {
  emoji: string;
  label: string;
  colorClass: string;
  threshold: number;
  nextThreshold: number | null;
}

const TIERS: DonorTier[] = [
  {
    emoji: '🌱',
    label: 'Seedling',
    colorClass: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20',
    threshold: 0,
    nextThreshold: 500,
  },
  {
    emoji: '🌳',
    label: 'Oak',
    colorClass: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20',
    threshold: 500,
    nextThreshold: 5000,
  },
  {
    emoji: '🌲',
    label: 'Grove',
    colorClass: 'bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20',
    threshold: 5000,
    nextThreshold: 25000,
  },
  {
    emoji: '🌍',
    label: 'Guardian',
    colorClass: 'bg-primary/10 text-primary border-primary/20',
    threshold: 25000,
    nextThreshold: null,
  },
];

export function getDonorTier(totalGiven: number): DonorTier {
  // Iterate from highest tier downward
  for (let i = TIERS.length - 1; i >= 0; i--) {
    if (totalGiven >= TIERS[i]!.threshold) {
      return TIERS[i]!;
    }
  }
  return TIERS[0]!;
}

// ─── Donor Warmth ─────────────────────────────────────────────────────────────

export type DonorWarmth = 'hot' | 'warm' | 'cold' | 'none';

export function getDonorWarmth(lastGiftDate?: string): DonorWarmth {
  if (!lastGiftDate) return 'none';
  const daysSince = (Date.now() - new Date(lastGiftDate).getTime()) / 86400000;
  if (daysSince < 30) return 'hot';
  if (daysSince < 90) return 'warm';
  return 'cold';
}

export const WARMTH_COLORS: Record<DonorWarmth, string> = {
  hot: 'bg-emerald-500',
  warm: 'bg-amber-500',
  cold: 'bg-red-400',
  none: 'bg-slate-300',
};

export const WARMTH_PULSE: Record<DonorWarmth, string> = {
  hot: 'shadow-[0_0_0_0_rgba(34,197,94,0.4)] animate-warmth-pulse-green',
  warm: 'shadow-[0_0_0_0_rgba(245,158,11,0.4)] animate-warmth-pulse-amber',
  cold: 'shadow-[0_0_0_0_rgba(248,113,113,0.4)] animate-warmth-pulse-red',
  none: '',
};

// ─── Impact Metrics ───────────────────────────────────────────────────────────

export interface ImpactMetric {
  label: string;
  divisor: number;
}

export const IMPACT_METRICS: ImpactMetric[] = [
  { label: 'meals provided', divisor: 5 },
  { label: 'school supply kits', divisor: 25 },
  { label: 'medical checkups funded', divisor: 75 },
  { label: 'trees planted', divisor: 15 },
];

export function getImpactMetric(): ImpactMetric {
  const dayOfMonth = new Date().getDate();
  return IMPACT_METRICS[dayOfMonth % IMPACT_METRICS.length]!;
}

export function calculateImpact(totalDonated: number, metric: ImpactMetric): number {
  return Math.floor(totalDonated / metric.divisor);
}
