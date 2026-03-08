'use client';

import { useEffect, useRef, useState } from 'react';
import { Users } from 'lucide-react';
import { AgentDots } from '@/components/ui/agent-loader';
import { cn } from '@dl/ui/lib/utils';
import { useSegmentMutations } from '@dl/api';
import type { RuleGroup, SegmentPreview as SegmentPreviewType } from '@dl/api';

interface SegmentPreviewProps {
  rules: RuleGroup;
}

export function SegmentPreview({ rules }: SegmentPreviewProps) {
  const { preview } = useSegmentMutations();
  const [data, setData] = useState<SegmentPreviewType | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rulesJson = JSON.stringify(rules);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    const hasRules = rules.rules && rules.rules.length > 0;
    if (!hasRules) {
      setData(null);
      return;
    }

    debounceRef.current = setTimeout(() => {
      preview.mutate(rules, {
        onSuccess: (result) => setData(result),
      });
    }, 600);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [rulesJson]);

  const isLoading = preview.isPending;

  if (!rules.rules || rules.rules.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border/60 p-4 text-center">
        <p className="text-[13px] text-muted-foreground">
          Add rules above to preview matching contacts
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-border/60 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4 text-muted-foreground" />
          <span className="text-[13px] font-medium">Preview</span>
        </div>
        {isLoading && <AgentDots size="sm" />}
      </div>

      {data && !isLoading && (
        <>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-bold tracking-tight">{data.count.toLocaleString()}</span>
            <span className="text-[13px] text-muted-foreground">
              contact{data.count !== 1 ? 's' : ''} match
            </span>
          </div>

          {data.samples.length > 0 && (
            <div className="space-y-1">
              <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                Sample matches
              </p>
              <div className="divide-y divide-border/40">
                {data.samples.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-1.5">
                    <div className="flex items-center gap-2">
                      <div className="h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
                        {((s.firstName ?? '')[0] ?? (s.email ?? '?')[0] ?? '?').toUpperCase()}
                      </div>
                      <span className="text-[13px]">
                        {[s.firstName, s.lastName].filter(Boolean).join(' ') || s.email || 'Unknown'}
                      </span>
                    </div>
                    <span className="text-[12px] text-muted-foreground">
                      {s.donorStatus ?? ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
