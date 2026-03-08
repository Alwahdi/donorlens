'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';

export type DonixEntityType = 'donor' | 'campaign' | 'event' | 'pledge' | 'donation' | 'dashboard' | 'unknown';

export interface DonixPageContext {
  entityType: DonixEntityType;
  entityId: string | null;
  pagePath: string;
  isDetailPage: boolean;
}

const ENTITY_PATTERNS: Array<{ pattern: RegExp; type: DonixEntityType }> = [
  { pattern: /\/dashboard\/donors\/([^/]+)/, type: 'donor' },
  { pattern: /\/dashboard\/campaigns\/([^/]+)/, type: 'campaign' },
  { pattern: /\/dashboard\/events\/([^/]+)/, type: 'event' },
  { pattern: /\/dashboard\/pledges\/([^/]+)/, type: 'pledge' },
  { pattern: /\/dashboard\/donations\/([^/]+)/, type: 'donation' },
  { pattern: /\/dashboard$/, type: 'dashboard' },
];

export function useDonixContext(): DonixPageContext {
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
      entityType: 'unknown' as DonixEntityType,
      entityId: null,
      pagePath: pathname,
      isDetailPage: false,
    };
  }, [pathname]);
}
