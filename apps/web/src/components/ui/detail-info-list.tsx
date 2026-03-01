import { cn } from '@dl/ui/lib/utils';

interface DetailInfoRowProps {
  label: string;
  children: React.ReactNode;
  /** Extra class on the label column */
  labelWidth?: string;
}

export function DetailInfoRow({ label, children, labelWidth = 'w-28' }: DetailInfoRowProps) {
  return (
    <div className="flex items-start gap-3 py-1.5 border-b border-border/40 last:border-0">
      <span
        className={cn(
          'shrink-0 text-[11px] font-medium uppercase tracking-wide text-muted-foreground pt-0.5',
          labelWidth
        )}
      >
        {label}
      </span>
      <div className="flex-1 min-w-0 text-[13px] text-foreground">{children}</div>
    </div>
  );
}

interface DetailInfoListProps {
  children: React.ReactNode;
  className?: string;
}

export function DetailInfoList({ children, className }: DetailInfoListProps) {
  return <div className={cn('divide-y divide-border/40', className)}>{children}</div>;
}
