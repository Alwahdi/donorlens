export const AVATAR_COLORS: string[] = [
  'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  'bg-violet-500/10 text-violet-700 dark:text-violet-400',
  'bg-pink-500/10 text-pink-700 dark:text-pink-400',
  'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  'bg-orange-500/10 text-orange-700 dark:text-orange-400',
  'bg-cyan-500/10 text-cyan-700 dark:text-cyan-400',
  'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  'bg-rose-500/10 text-rose-700 dark:text-rose-400',
];

export function getInitials(first?: string, last?: string): string {
  return ((first?.[0] ?? '') + (last?.[0] ?? '')).toUpperCase() || '?';
}

export function getAvatarColor(name: string): string {
  const idx = (name.charCodeAt(0) + (name.charCodeAt(1) || 0)) % AVATAR_COLORS.length;
  return AVATAR_COLORS[idx]!;
}
