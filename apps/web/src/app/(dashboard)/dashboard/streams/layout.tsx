'use client';

import { StreamsProvider } from '@/providers/StreamsProvider';

export default function DashboardStreamsLayout({ children }: { children: React.ReactNode }) {
  return <StreamsProvider>{children}</StreamsProvider>;
}
