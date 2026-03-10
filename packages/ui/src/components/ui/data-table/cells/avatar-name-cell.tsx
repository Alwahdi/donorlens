'use client';

import { cn } from '../../../../lib/utils';

interface AvatarNameCellProps {
  name: string;
  subtitle?: string;
  avatarUrl?: string;
  fallbackInitials?: string;
  href?: string;
  className?: string;
}

function getInitials(name: string, fallback?: string): string {
  if (fallback) return fallback;
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');
}

export function AvatarNameCell({
  name,
  subtitle,
  avatarUrl,
  fallbackInitials,
  href,
  className,
}: AvatarNameCellProps) {
  const initials = getInitials(name, fallbackInitials);

  const nameContent = href ? (
    <a href={href} className="font-medium text-sm hover:underline">
      {name}
    </a>
  ) : (
    <span className="font-medium text-sm">{name}</span>
  );

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-muted">
        {avatarUrl ? (
          <img src={avatarUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center text-xs font-medium text-muted-foreground">
            {initials}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div className="truncate">{nameContent}</div>
        {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
      </div>
    </div>
  );
}
