import { Skeleton } from '@dl/ui/components/ui/skeleton';

export function CampaignDetailSkeleton() {
  return (
    <div className="space-y-5">
      {/* Back nav */}
      <Skeleton className="h-8 w-28" />

      {/* Hero header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-4 flex-1">
          <Skeleton className="h-14 w-14 rounded-2xl shrink-0" />
          <div className="space-y-2 flex-1">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-64" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="h-4 w-48" />
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-8 w-24" />
        </div>
      </div>

      {/* NLP narrative card */}
      <div className="rounded-lg border border-border/60 overflow-hidden">
        <div className="flex flex-col sm:flex-row items-center gap-4 px-5 py-4">
          <Skeleton className="h-28 w-28 rounded-full shrink-0" />
          <div className="flex-1 space-y-2 w-full">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-7 w-44 mt-2" />
          </div>
        </div>
      </div>

      {/* Nudges */}
      <div className="rounded-lg border border-border/60 p-5 space-y-3">
        <Skeleton className="h-4 w-36" />
        <div className="space-y-2">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="flex items-start gap-2">
              <Skeleton className="h-1 w-1 rounded-full mt-2 shrink-0" />
              <Skeleton className="h-4 flex-1" />
            </div>
          ))}
        </div>
      </div>

      {/* Tabs */}
      <div className="space-y-4">
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-28 rounded-full" />
          ))}
        </div>
        <div className="space-y-1">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}
