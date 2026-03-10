'use client';

// ---------------------------------------------------------------------------
// Loading skeleton — standalone full-table skeleton + inline row skeleton
// ---------------------------------------------------------------------------

const WIDTH_PATTERN = ['40%', '60%', '30%', '50%', '20%'];

interface DataTableSkeletonProps {
  columns?: number;
  rows?: number;
  hasToolbar?: boolean;
  hasCheckbox?: boolean;
}

export function DataTableSkeleton({
  columns = 5,
  rows = 5,
  hasToolbar = true,
  hasCheckbox = false,
}: DataTableSkeletonProps) {
  const totalCols = hasCheckbox ? columns + 1 : columns;

  return (
    <div className="rounded-lg border border-border/60 overflow-hidden">
      {hasToolbar && (
        <div className="flex items-center gap-3 px-4 py-2 border-b border-border/40">
          <div className="h-8 w-48 bg-muted animate-pulse rounded" />
          <div className="ml-auto flex items-center gap-2">
            <div className="h-8 w-20 bg-muted animate-pulse rounded" />
            <div className="h-8 w-20 bg-muted animate-pulse rounded" />
          </div>
        </div>
      )}

      <div className="overflow-auto">
        <table className="w-full caption-bottom text-sm">
          <thead>
            <tr className="border-b border-border/40 bg-muted/30">
              {hasCheckbox && (
                <th className="h-8 w-10 px-3">
                  <div className="h-4 w-4 bg-muted animate-pulse rounded" />
                </th>
              )}
              {Array.from({ length: columns }).map((_, i) => (
                <th key={i} className="h-8 px-3 text-left align-middle">
                  <div
                    className="h-3 bg-muted animate-pulse rounded"
                    style={{ width: WIDTH_PATTERN[i % WIDTH_PATTERN.length] }}
                  />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: rows }).map((_, rowIndex) => (
              <tr key={rowIndex} className="border-b border-border/40">
                {hasCheckbox && (
                  <td className="px-3 py-3 align-middle">
                    <div className="h-4 w-4 bg-muted animate-pulse rounded" />
                  </td>
                )}
                {Array.from({ length: columns }).map((_, colIndex) => (
                  <td key={colIndex} className="px-3 py-3 align-middle">
                    <div
                      className="h-4 bg-muted animate-pulse rounded"
                      style={{
                        width: WIDTH_PATTERN[(colIndex + rowIndex) % WIDTH_PATTERN.length],
                      }}
                    />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Inline row skeleton (used inside DataTableBody when loading)
// ---------------------------------------------------------------------------

interface DataTableRowSkeletonProps {
  columns: number;
  rows?: number;
}

export function DataTableRowSkeleton({ columns, rows = 5 }: DataTableRowSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr key={rowIndex} className="border-b border-border/40">
          {Array.from({ length: columns }).map((_, colIndex) => (
            <td key={colIndex} className="px-3 py-2.5 align-middle">
              <div
                className="relative h-[14px] overflow-hidden rounded-sm bg-muted"
                style={{
                  width: WIDTH_PATTERN[(colIndex + rowIndex) % WIDTH_PATTERN.length],
                }}
              >
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(90deg, transparent 0%, hsl(var(--muted-foreground) / 0.07) 40%, hsl(var(--muted-foreground) / 0.12) 50%, hsl(var(--muted-foreground) / 0.07) 60%, transparent 100%)',
                    backgroundSize: '300% 100%',
                    animation: 'skeleton-shimmer 1.6s ease-in-out infinite',
                    animationDelay: `${rowIndex * 80 + colIndex * 40}ms`,
                  }}
                />
              </div>
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}
