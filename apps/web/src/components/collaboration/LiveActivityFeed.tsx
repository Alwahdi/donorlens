'use client';

import { useActivityFeed } from '@/hooks/useActivityFeed';
import { formatDistanceToNow } from 'date-fns';

const actionColors: Record<string, string> = {
  created: 'text-emerald-500',
  updated: 'text-blue-500',
  deleted: 'text-red-500',
};

const typeIcons: Record<string, string> = {
  donation: '$',
  contact: '@',
  campaign: '#',
  event: 'E',
  task: 'T',
  workflow: 'W',
  form: 'F',
  import: 'I',
};

export function LiveActivityFeed({ maxItems = 20 }: { maxItems?: number }) {
  const feed = useActivityFeed();

  if (feed.length === 0) {
    return <div className="text-sm text-zinc-500 py-4 text-center">No recent activity</div>;
  }

  return (
    <div className="space-y-2">
      {feed.slice(0, maxItems).map((event, i) => (
        <div
          key={`${event.entityId}-${event.timestamp}-${i}`}
          className="flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-xs font-bold text-zinc-600 dark:text-zinc-400 shrink-0">
            {typeIcons[event.type] ?? '?'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm truncate">
              <span className="font-medium">{event.userName}</span>{' '}
              <span className={actionColors[event.action] ?? 'text-zinc-500'}>{event.action}</span>{' '}
              <span className="text-zinc-600 dark:text-zinc-400">{event.summary}</span>
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {formatDistanceToNow(new Date(event.timestamp), { addSuffix: true })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
