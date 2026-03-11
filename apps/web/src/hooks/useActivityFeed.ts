'use client';

import { useSocket } from '@/providers/SocketProvider';

export function useActivityFeed() {
  const { activityFeed } = useSocket();
  return activityFeed;
}
