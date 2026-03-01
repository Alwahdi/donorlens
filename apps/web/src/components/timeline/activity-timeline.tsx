'use client';

import { formatDistanceToNow } from 'date-fns';
import { DollarSign, Mail, Calendar, FileText, CheckSquare, Phone, Star } from 'lucide-react';
import { Timeline, type TimelineItem } from '@dl/ui/components/ui/timeline';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { useState } from 'react';

export type ActivityType = 'donation' | 'email' | 'event' | 'note' | 'task' | 'call' | 'upgrade';

export interface Activity {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  amount?: number;
  user?: string;
  timestamp: string; // ISO date string
}

const ACTIVITY_CONFIG: Record<
  ActivityType,
  {
    icon: React.ReactNode;
    iconColor: string;
    badgeVariant: 'default' | 'success' | 'info' | 'warning' | 'secondary' | 'outline';
    label: string;
  }
> = {
  donation: {
    icon: <DollarSign className="h-4 w-4" />,
    iconColor: 'text-emerald-600 bg-emerald-50 border-emerald-100',
    badgeVariant: 'success',
    label: 'Donation',
  },
  email: {
    icon: <Mail className="h-4 w-4" />,
    iconColor: 'text-blue-600 bg-blue-50 border-blue-100',
    badgeVariant: 'info',
    label: 'Email',
  },
  event: {
    icon: <Calendar className="h-4 w-4" />,
    iconColor: 'text-purple-600 bg-purple-50 border-purple-100',
    badgeVariant: 'secondary',
    label: 'Event',
  },
  note: {
    icon: <FileText className="h-4 w-4" />,
    iconColor: 'text-amber-600 bg-amber-50 border-amber-100',
    badgeVariant: 'warning',
    label: 'Note',
  },
  task: {
    icon: <CheckSquare className="h-4 w-4" />,
    iconColor: 'text-red-600 bg-red-50 border-red-100',
    badgeVariant: 'default',
    label: 'Task',
  },
  call: {
    icon: <Phone className="h-4 w-4" />,
    iconColor: 'text-teal-600 bg-teal-50 border-teal-100',
    badgeVariant: 'secondary',
    label: 'Call',
  },
  upgrade: {
    icon: <Star className="h-4 w-4" />,
    iconColor: 'text-orange-600 bg-orange-50 border-orange-100',
    badgeVariant: 'warning',
    label: 'Upgrade',
  },
};

const PAGE_SIZE = 10;

interface ActivityTimelineProps {
  activities: Activity[];
  loading?: boolean;
}

function formatAmount(amount: number) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function formatTimestamp(iso: string) {
  try {
    return formatDistanceToNow(new Date(iso), { addSuffix: true });
  } catch {
    return iso;
  }
}

export function ActivityTimeline({ activities, loading }: ActivityTimelineProps) {
  const [page, setPage] = useState(1);
  const visible = activities.slice(0, page * PAGE_SIZE);
  const hasMore = visible.length < activities.length;

  const items: TimelineItem[] = visible.map((activity) => {
    const config = ACTIVITY_CONFIG[activity.type];
    const description = [
      activity.amount ? formatAmount(activity.amount) : null,
      activity.user ? `by ${activity.user}` : null,
      activity.description,
    ]
      .filter(Boolean)
      .join(' · ');

    return {
      id: activity.id,
      icon: config.icon,
      iconColor: config.iconColor,
      title: activity.title,
      description: description || undefined,
      timestamp: formatTimestamp(activity.timestamp),
      badge: (
        <Badge variant={config.badgeVariant} size="sm" shape="pill">
          {config.label}
        </Badge>
      ),
    };
  });

  return (
    <div>
      <Timeline items={items} loading={loading} emptyState="No activity recorded yet" />
      {hasMore && (
        <div className="mt-4 text-center">
          <Button variant="outline" size="sm" onClick={() => setPage((p) => p + 1)}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
