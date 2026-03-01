'use client';

export function WidgetSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center rounded-lg border border-border/40 bg-muted/30 animate-pulse">
      <div className="h-4 w-24 rounded bg-muted/50" />
    </div>
  );
}
