import { Card, CardContent } from '../ui/card';
import { cn } from '../../lib/utils';
import { TrendingUp, TrendingDown } from 'lucide-react';

export interface DetailMetricCardProps {
  /** Metric label */
  label: string;

  /** Primary value */
  value: string | number;

  /** Icon component */
  icon: React.ReactNode;

  /** Optional trend indicator (e.g., "+12%") */
  trend?: string;

  /** Whether trend is positive */
  trendUp?: boolean;

  /** Optional subtext below value */
  subtext?: string;

  /** Accent color class (e.g., "text-blue-500") */
  accentColor?: string;

  /** Background color class for icon (e.g., "bg-blue-500/10") */
  iconBgColor?: string;

  /** Click handler */
  onClick?: () => void;

  /** Custom className */
  className?: string;
}

export function DetailMetricCard({
  label,
  value,
  icon,
  trend,
  trendUp,
  subtext,
  accentColor = 'text-primary',
  iconBgColor = 'bg-primary/10',
  onClick,
  className,
}: DetailMetricCardProps) {
  return (
    <Card
      className={cn(
        onClick && 'cursor-pointer hover:border-primary/50 transition-colors',
        className
      )}
      onClick={onClick}
    >
      <CardContent className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-muted-foreground mb-1">{label}</p>
            <div className="flex items-baseline gap-2 mb-1">
              <p className="text-2xl font-bold tracking-tight truncate">{value}</p>
              {trend && (
                <span
                  className={cn(
                    'text-xs font-medium flex items-center gap-0.5',
                    trendUp ? 'text-emerald-500' : 'text-red-500'
                  )}
                >
                  {trendUp ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : (
                    <TrendingDown className="h-3 w-3" />
                  )}
                  {trend}
                </span>
              )}
            </div>
            {subtext && <p className="text-xs text-muted-foreground truncate">{subtext}</p>}
          </div>

          <div
            className={cn(
              'flex h-10 w-10 items-center justify-center rounded-xl flex-shrink-0',
              iconBgColor
            )}
          >
            <div className={accentColor}>{icon}</div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
