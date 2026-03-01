'use client';

import { motion } from 'framer-motion';
import type { Insight } from '@dl/api';
import {
  Lightbulb,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  UserMinus,
  Star,
  BarChart3,
  CheckCircle,
  X,
  Eye,
} from 'lucide-react';

const severityStyles: Record<string, { bg: string; border: string; icon: string; badge: string }> = {
  info: {
    bg: 'bg-blue-50 dark:bg-blue-950/30',
    border: 'border-blue-200 dark:border-blue-800',
    icon: 'text-blue-600 dark:text-blue-400',
    badge: 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
  },
  warning: {
    bg: 'bg-amber-50 dark:bg-amber-950/30',
    border: 'border-amber-200 dark:border-amber-800',
    icon: 'text-amber-600 dark:text-amber-400',
    badge: 'bg-amber-100 text-amber-700 dark:bg-amber-900 dark:text-amber-300',
  },
  critical: {
    bg: 'bg-red-50 dark:bg-red-950/30',
    border: 'border-red-200 dark:border-red-800',
    icon: 'text-red-600 dark:text-red-400',
    badge: 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
  },
  positive: {
    bg: 'bg-green-50 dark:bg-green-950/30',
    border: 'border-green-200 dark:border-green-800',
    icon: 'text-green-600 dark:text-green-400',
    badge: 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
  },
};

const typeIcons: Record<string, React.ElementType> = {
  lapsed_donor: UserMinus,
  upgrade_candidate: Star,
  anomaly: AlertTriangle,
  engagement_drop: TrendingDown,
  milestone: CheckCircle,
  trend: TrendingUp,
  recommendation: Lightbulb,
};

const typeLabels: Record<string, string> = {
  lapsed_donor: 'Lapsed Donor',
  upgrade_candidate: 'Upgrade Candidate',
  anomaly: 'Anomaly',
  engagement_drop: 'Engagement Drop',
  milestone: 'Milestone',
  trend: 'Trend',
  recommendation: 'Recommendation',
};

function timeAgo(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
  return date.toLocaleDateString();
}

interface InsightCardProps {
  insight: Insight;
  onMarkRead?: (id: string) => void;
  onDismiss?: (id: string) => void;
}

export function InsightCard({ insight, onMarkRead, onDismiss }: InsightCardProps) {
  const style = severityStyles[insight.severity] ?? severityStyles.info;
  const Icon = typeIcons[insight.type] ?? BarChart3;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      className={`rounded-lg border p-4 ${style.bg} ${style.border} ${insight.isRead ? 'opacity-70' : ''}`}
    >
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 shrink-0 ${style.icon}`}>
          <Icon className="h-5 w-5" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${style.badge}`}>
              {typeLabels[insight.type] ?? insight.type}
            </span>
            <span className="text-xs text-muted-foreground">
              {timeAgo(insight.createdAt)}
            </span>
            {!insight.isRead && (
              <span className="h-2 w-2 rounded-full bg-blue-500" />
            )}
          </div>

          <h4 className="mt-1 text-sm font-semibold text-foreground">
            {insight.title}
          </h4>

          <p className="mt-0.5 text-sm text-muted-foreground">
            {insight.summary}
          </p>
        </div>

        <div className="flex shrink-0 gap-1">
          {!insight.isRead && onMarkRead && (
            <button
              onClick={() => onMarkRead(insight.id)}
              className="rounded p-1 text-muted-foreground/60 hover:bg-muted hover:text-foreground"
              title="Mark as read"
            >
              <Eye className="h-4 w-4" />
            </button>
          )}
          {onDismiss && (
            <button
              onClick={() => onDismiss(insight.id)}
              className="rounded p-1 text-muted-foreground/60 hover:bg-muted hover:text-foreground"
              title="Dismiss"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </motion.div>
  );
}
