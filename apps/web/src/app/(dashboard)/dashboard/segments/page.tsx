'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Button } from '@dl/ui/components/ui';
import {
  Plus,
  Sparkles,
  Users,
  RefreshCw,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
} from 'lucide-react';
import { cn } from '@dl/ui/lib/utils';
import { containerVariants, itemVariants } from '@/lib/motion';
import { EmptyState } from '@/components/ui/empty-state';
import { useSegmentListQuery, type Segment } from '@dl/api';
import { CreateSegmentSheet } from '@/components/segments/CreateSegmentSheet';
import { formatRelativeDate } from '@/lib/format';
import { useActionDeps } from '@/lib/actions/use-action-deps';

const PAGE_SIZE = 12;

const SOURCE_LABEL: Record<string, { label: string; color: string }> = {
  manual: {
    label: 'Manual',
    color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20',
  },
  ai: {
    label: 'AI',
    color: 'bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20',
  },
  automation: {
    label: 'Auto',
    color: 'bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20',
  },
};

export default function SegmentsPage() {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const { data: segments, isLoading, isError, refetch } = useSegmentListQuery();
  const { sheetState } = useActionDeps();

  const totalPages = Math.max(1, Math.ceil((segments?.length ?? 0) / PAGE_SIZE));
  const paginatedSegments = useMemo(
    () => (segments ?? []).slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [segments, page]
  );

  return (
    <motion.div
      className="space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div>
          <h1 className="text-[18px] font-semibold tracking-tight text-foreground">
            Smart Segments
          </h1>
          <p className="mt-0.5 text-[13px] text-muted-foreground">
            Rule-based donor segmentation
          </p>
        </div>
        <Button size="sm" className="text-[13px]" onClick={() => sheetState.openSheet('create-segment')}>
          <Plus className="mr-1.5 h-3.5 w-3.5" />
          New Segment
        </Button>
      </motion.div>

      {isLoading ? (
        <motion.div variants={itemVariants} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <div
              key={i}
              className="h-[140px] animate-pulse rounded-xl border border-border/60 bg-muted/40"
            />
          ))}
        </motion.div>
      ) : isError ? (
        <motion.div variants={itemVariants}>
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <AlertTriangle className="h-8 w-8 text-destructive" />
            <p className="text-[13px] text-muted-foreground">Failed to load segments</p>
            <Button variant="outline" size="sm" onClick={() => refetch()}>
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />
              Retry
            </Button>
          </div>
        </motion.div>
      ) : !segments || segments.length === 0 ? (
        <motion.div variants={itemVariants}>
          <EmptyState
            icon={Sparkles}
            title="No segments yet"
            description="Create your first segment to group and target contacts based on rules."
            action={
              <Button size="sm" className="text-[13px]" onClick={() => sheetState.openSheet('create-segment')}>
                <Plus className="mr-1.5 h-3.5 w-3.5" />
                Create Segment
              </Button>
            }
          />
        </motion.div>
      ) : (
        <motion.div variants={itemVariants}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {paginatedSegments.map((segment) => {
              const src = SOURCE_LABEL[segment.source] ?? SOURCE_LABEL.manual;
              return (
                <button
                  key={segment.id}
                  type="button"
                  onClick={() => router.push(`/dashboard/segments/${segment.id}`)}
                  className={cn(
                    'group relative flex flex-col rounded-xl border border-border/60 bg-card p-4 text-left transition-all',
                    'hover:border-border hover:shadow-sm'
                  )}
                >
                  <div className="flex items-start justify-between">
                    <h3 className="text-[14px] font-semibold text-foreground line-clamp-1">
                      {segment.name}
                    </h3>
                    <span
                      className={cn(
                        'inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-medium',
                        src.color
                      )}
                    >
                      {src.label}
                    </span>
                  </div>

                  {segment.description && (
                    <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground line-clamp-2">
                      {segment.description}
                    </p>
                  )}

                  <div className="mt-auto pt-3 flex items-center gap-3 text-[12px] text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Users className="h-3 w-3" />
                      {(segment.contactCount ?? 0).toLocaleString()}
                    </span>
                    {segment.lastComputedAt && (
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {formatRelativeDate(segment.lastComputedAt)}
                      </span>
                    )}
                    {segment.isDynamic && (
                      <span className="flex items-center gap-1">
                        <RefreshCw className="h-3 w-3" />
                        Dynamic
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-4 flex items-center justify-between border-t border-border/40 pt-4">
              <p className="text-[12px] text-muted-foreground">
                Showing {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, segments.length)} of{' '}
                {segments.length}
              </p>
              <div className="flex items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </Button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                  <Button
                    key={p}
                    variant={p === page ? 'default' : 'outline'}
                    size="sm"
                    className="h-7 w-7 p-0 text-[12px]"
                    onClick={() => setPage(p)}
                  >
                    {p}
                  </Button>
                ))}
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 w-7 p-0"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </Button>
              </div>
            </div>
          )}
        </motion.div>
      )}

      <CreateSegmentSheet
        open={sheetState.isOpen('create-segment')}
        onClose={() => sheetState.closeSheet('create-segment')}
        onSuccess={() => refetch()}
      />
    </motion.div>
  );
}
