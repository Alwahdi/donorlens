'use client';

import { InsightFeed } from '@/components/insights/InsightFeed';

export function InsightFeedWidget() {
  return (
    <div className="h-full overflow-hidden">
      <InsightFeed filters={{ isRead: false, isDismissed: false, limit: 5 }} compact />
    </div>
  );
}
