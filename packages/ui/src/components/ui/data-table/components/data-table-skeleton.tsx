'use client';

// ---------------------------------------------------------------------------
// Loading skeleton — per-cell shimmer wave, not just animate-pulse
// ---------------------------------------------------------------------------

interface DataTableSkeletonProps {
  columns: number;
  rows?: number;
}

// Column width distribution (first col is widest — name/primary)
function getCellWidth(colIndex: number, totalCols: number): string {
  if (colIndex === 0) return '55%';
  if (colIndex === totalCols - 1) return '32px';
  const widths = ['72%', '48%', '64%', '56%', '40%'];
  return widths[colIndex % widths.length] ?? '60%';
}

export function DataTableSkeleton({ columns, rows = 5 }: DataTableSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, rowIndex) => (
        <tr
          key={rowIndex}
          className="border-b border-border/40"
          style={{
            // Stagger the wave across rows
            animationDelay: `${rowIndex * 80}ms`,
          }}
        >
          {Array.from({ length: columns }).map((_, colIndex) => (
            <td key={colIndex} className="px-3 py-2.5 align-middle">
              <div
                className="relative h-[14px] overflow-hidden rounded-sm bg-muted"
                style={{ width: getCellWidth(colIndex, columns) }}
              >
                {/* Shimmer sweep — a bright gradient moving left-to-right */}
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
