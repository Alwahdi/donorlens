'use client';

import { useContext } from 'react';
import { StreamsContext } from '@/providers/StreamsProvider';

export function useStreams() {
  const context = useContext(StreamsContext);
  if (!context) throw new Error('useStreams must be used within StreamsProvider');
  return context;
}
