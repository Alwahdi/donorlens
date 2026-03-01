import { cn } from '../../lib/utils';

export interface DetailPageShellProps {
  children: React.ReactNode;
  className?: string;
  /** Max width constraint */
  maxWidth?: 'full' | '7xl' | '6xl' | '5xl';
}

export function DetailPageShell({ children, className, maxWidth = '7xl' }: DetailPageShellProps) {
  const maxWidthClass = {
    full: 'max-w-full',
    '7xl': 'max-w-7xl',
    '6xl': 'max-w-6xl',
    '5xl': 'max-w-5xl',
  }[maxWidth];

  return (
    <div className={cn('w-full mx-auto space-y-6 px-6 py-6', maxWidthClass, className)}>
      {children}
    </div>
  );
}
