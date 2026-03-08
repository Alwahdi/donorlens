'use client';

import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import {
  Plus,
  Pencil,
  Trash2,
  Eye,
  History,
  ChevronDown,
  ChevronRight,
  User,
} from 'lucide-react';
import { Badge } from '@dl/ui/components/ui/badge';
import { Button } from '@dl/ui/components/ui/button';
import { cn } from '@dl/ui/lib/utils';
import { useActivityQuery, type ActivityEntry } from '@dl/api';

const ACTION_CONFIG: Record<string, { icon: typeof Plus; label: string; color: string }> = {
  create: { icon: Plus, label: 'Created', color: 'text-emerald-600 bg-emerald-50 border-emerald-200' },
  update: { icon: Pencil, label: 'Updated', color: 'text-blue-600 bg-blue-50 border-blue-200' },
  delete: { icon: Trash2, label: 'Deleted', color: 'text-red-600 bg-red-50 border-red-200' },
  read: { icon: Eye, label: 'Viewed', color: 'text-slate-600 bg-slate-50 border-slate-200' },
};

function ChangeDiff({ changes }: { changes: ActivityEntry['changes'] }) {
  const [expanded, setExpanded] = useState(false);
  if (!changes?.before && !changes?.after) return null;

  const changedKeys = new Set([
    ...Object.keys(changes?.before ?? {}),
    ...Object.keys(changes?.after ?? {}),
  ]);

  const diffs = [...changedKeys]
    .filter((key) => {
      const before = (changes?.before as any)?.[key];
      const after = (changes?.after as any)?.[key];
      return JSON.stringify(before) !== JSON.stringify(after);
    })
    .filter((key) => !['updatedAt', 'updated_at', 'id', 'organizationId', 'organization_id'].includes(key));

  if (diffs.length === 0) return null;

  return (
    <div className="mt-1.5">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
      >
        {expanded ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
        {diffs.length} field{diffs.length !== 1 ? 's' : ''} changed
      </button>
      {expanded && (
        <div className="mt-1.5 rounded-md border border-border/60 bg-muted/30 p-2 text-[11px] font-mono space-y-1">
          {diffs.map((key) => {
            const before = (changes?.before as any)?.[key];
            const after = (changes?.after as any)?.[key];
            return (
              <div key={key} className="flex items-start gap-2">
                <span className="text-muted-foreground shrink-0 min-w-[100px]">{key}</span>
                {before !== undefined && (
                  <span className="text-red-600 line-through truncate max-w-[200px]">
                    {String(before)}
                  </span>
                )}
                {after !== undefined && (
                  <span className="text-emerald-600 truncate max-w-[200px]">
                    {String(after)}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface AuditHistoryProps {
  resourceType: string;
  resourceId: string;
}

export function AuditHistory({ resourceType, resourceId }: AuditHistoryProps) {
  const { data: entries = [], isLoading } = useActivityQuery(
    { resourceType, resourceId, limit: 50 },
    !!resourceId
  );

  if (isLoading) {
    return (
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="flex gap-3">
            <div className="h-8 w-8 rounded-full agent-shimmer shrink-0" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-48 agent-shimmer rounded" />
              <div className="h-2.5 w-32 agent-shimmer rounded" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 gap-3 text-center">
        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-muted">
          <History className="h-5 w-5 text-muted-foreground" />
        </div>
        <p className="text-[13px] font-medium text-foreground">No history yet</p>
        <p className="text-[12px] text-muted-foreground max-w-[240px]">
          Changes to this {resourceType} will appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="relative">
      {/* Timeline line */}
      <div className="absolute left-[15px] top-4 bottom-4 w-px bg-border" />

      <div className="space-y-0">
        {entries.map((entry) => {
          const cfg = ACTION_CONFIG[entry.action] ?? ACTION_CONFIG.update;
          const Icon = cfg.icon;

          return (
            <div key={entry.id} className="relative flex gap-3 py-3 first:pt-0">
              <div
                className={cn(
                  'relative z-10 flex h-8 w-8 shrink-0 items-center justify-center rounded-full border',
                  cfg.color
                )}
              >
                <Icon className="h-3.5 w-3.5" />
              </div>
              <div className="flex-1 min-w-0 pt-0.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[12px] font-medium text-foreground">
                    {cfg.label}
                  </span>
                  <Badge variant="outline" size="sm">
                    {entry.resourceType}
                  </Badge>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-muted-foreground">
                  <User className="h-3 w-3" />
                  <span>{entry.userName}</span>
                  <span>·</span>
                  <span>
                    {formatDistanceToNow(new Date(entry.createdAt), { addSuffix: true })}
                  </span>
                </div>
                {entry.action === 'update' && entry.changes && (
                  <ChangeDiff changes={entry.changes} />
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
