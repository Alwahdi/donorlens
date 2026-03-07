'use client';

import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Heart } from 'lucide-react';

interface RecentDonor {
  displayName: string;
  amount: number;
  createdAt: string;
}

function timeAgo(dateStr: string): string {
  const seconds = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

const AVATAR_COLORS = ['#10b981', '#8b5cf6', '#f59e0b', '#ef4444', '#3b82f6', '#ec4899', '#14b8a6', '#f97316'];

function getAvatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

interface RecentDonorsFeedProps {
  campaignSlug: string;
  className?: string;
  onTodayCount?: (count: number) => void;
}

export function RecentDonorsFeed({ campaignSlug, className, onTodayCount }: RecentDonorsFeedProps) {
  const [donors, setDonors] = useState<RecentDonor[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchDonors = useCallback(async () => {
    try {
      const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${API}/public/campaigns/${campaignSlug}/recent-donors`);
      if (res.ok) {
        const json = await res.json();
        const data = json.data || {};
        setDonors(data.donors || []);
        onTodayCount?.(data.todayCount ?? 0);
      }
    } catch {
      // Silently fail -- feed is non-critical
    } finally {
      setLoading(false);
    }
  }, [campaignSlug, onTodayCount]);

  useEffect(() => {
    fetchDonors();
    const interval = setInterval(fetchDonors, 30000);
    return () => clearInterval(interval);
  }, [fetchDonors]);

  if (loading || donors.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.1 }}
      className={`rounded-2xl border border-white/[0.07] bg-white/[0.04] px-5 py-5 backdrop-blur-sm ${className ?? ''}`}
    >
      <div className="flex items-center gap-2 mb-3">
        <Heart className="h-3.5 w-3.5 text-emerald-400" />
        <span className="text-xs font-medium tracking-wide uppercase text-white/40">
          Recent Supporters
        </span>
      </div>
      <div className="space-y-1">
        <AnimatePresence mode="popLayout">
          {donors.slice(0, 8).map((donor, i) => {
            const color = getAvatarColor(donor.displayName);
            return (
              <motion.div
                key={`${donor.createdAt}-${i}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25, delay: i * 0.04 }}
                className="flex items-center justify-between py-2 px-3 rounded-xl border border-white/[0.05] bg-white/[0.03]"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="h-7 w-7 rounded-full flex items-center justify-center text-xs font-semibold shrink-0"
                    style={{ background: `${color}20`, color }}
                  >
                    {donor.displayName[0]?.toUpperCase() || '?'}
                  </div>
                  <span className="text-sm font-medium truncate text-white/85">
                    {donor.displayName}
                  </span>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-semibold tabular-nums text-emerald-400">
                    ${donor.amount.toLocaleString()}
                  </span>
                  <span className="text-[11px] text-white/30">
                    {timeAgo(donor.createdAt)}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
