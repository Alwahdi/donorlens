'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

export type StreamEntityType =
  | 'donor'
  | 'campaign'
  | 'event'
  | 'pledge'
  | 'donation'
  | 'dashboard'
  | 'unknown';

export interface StreamPageContext {
  entityType: StreamEntityType;
  entityId: string | null;
  pagePath: string;
  isDetailPage: boolean;
}

const ENTITY_PATTERNS: Array<{ pattern: RegExp; type: StreamEntityType }> = [
  { pattern: /\/dashboard\/donors\/([^/]+)/, type: 'donor' },
  { pattern: /\/dashboard\/campaigns\/([^/]+)/, type: 'campaign' },
  { pattern: /\/dashboard\/events\/([^/]+)/, type: 'event' },
  { pattern: /\/dashboard\/pledges\/([^/]+)/, type: 'pledge' },
  { pattern: /\/dashboard\/donations\/([^/]+)/, type: 'donation' },
  { pattern: /\/dashboard$/, type: 'dashboard' },
];

export function useStreamContext(): StreamPageContext {
  const pathname = usePathname();

  return useMemo(() => {
    for (const { pattern, type } of ENTITY_PATTERNS) {
      const match = pathname.match(pattern);
      if (match) {
        return {
          entityType: type,
          entityId: match[1] && match[1] !== 'new' ? match[1] : null,
          pagePath: pathname,
          isDetailPage: !!match[1] && match[1] !== 'new',
        };
      }
    }

    return {
      entityType: 'unknown' as StreamEntityType,
      entityId: null,
      pagePath: pathname,
      isDetailPage: false,
    };
  }, [pathname]);
}
