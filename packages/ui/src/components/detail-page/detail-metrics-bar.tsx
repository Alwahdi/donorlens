import { DetailMetricCard, type DetailMetricCardProps } from './detail-metric-card';
import { cn } from '../../lib/utils';

export interface DetailMetricsBarProps {
  /** Array of metrics to display */
  metrics: DetailMetricCardProps[];

  /** Number of columns on desktop (2-4) */
  columns?: 2 | 3 | 4;

  /** Custom className */
  className?: string;
}

export function DetailMetricsBar({ metrics, columns = 4, className }: DetailMetricsBarProps) {
  const gridColsClass = {
    2: 'lg:grid-cols-2',
    3: 'lg:grid-cols-3',
    4: 'lg:grid-cols-4',
  }[columns];

  return (
    <div className={cn('grid grid-cols-1 sm:grid-cols-2 gap-4', gridColsClass, className)}>
      {metrics.map((metric, index) => (
        <DetailMetricCard key={index} {...metric} />
      ))}
    </div>
  );
}
