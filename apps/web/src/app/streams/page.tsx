'use client';

export const dynamic = 'force-dynamic';

import { StreamContent } from '@/components/streams/StreamContent';
import { StreamInputBar } from '@/components/streams/StreamInputBar';

export default function StreamsPage() {
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">
        <StreamContent />
      </div>
      <StreamInputBar />
    </div>
  );
}
