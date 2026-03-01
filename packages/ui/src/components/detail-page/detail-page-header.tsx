import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Button, type ButtonProps } from '../ui/button';
import { Badge, type BadgeProps } from '../ui/badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/dropdown-menu';
import { MoreHorizontal } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface DetailPageBreadcrumb {
  label: string;
  href: string;
}

export interface DetailPageBadge {
  label: string;
  variant?: BadgeProps['variant'];
  className?: string;
}

export interface DetailPageAction {
  label: string;
  icon?: React.ReactNode;
  variant?: ButtonProps['variant'];
  size?: ButtonProps['size'];
  onClick?: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export interface DetailPageHeaderProps {
  /** Entity icon (e.g., <User className="h-5 w-5" />) */
  icon?: React.ReactNode;

  /** Primary title */
  title: string;

  /** Subtitle or meta info */
  subtitle?: React.ReactNode;

  /** Status/type badges */
  badges?: DetailPageBadge[];

  /** Primary action buttons (max 2 recommended) */
  primaryActions?: DetailPageAction[];

  /** Secondary actions (shown in dropdown) */
  secondaryActions?: DetailPageAction[];

  /** Breadcrumb navigation */
  breadcrumbs?: DetailPageBreadcrumb[];

  /** Optional back button */
  backHref?: string;
  backLabel?: string;

  /** Custom className */
  className?: string;
}

export function DetailPageHeader({
  icon,
  title,
  subtitle,
  badges,
  primaryActions = [],
  secondaryActions = [],
  breadcrumbs,
  backHref,
  backLabel,
  className,
}: DetailPageHeaderProps) {
  return (
    <div className={cn('space-y-4 pb-6', className)}>
      {/* Breadcrumbs */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          {breadcrumbs.map((crumb, index) => (
            <div key={crumb.href} className="flex items-center gap-2">
              <Link href={crumb.href} className="hover:text-foreground transition-colors">
                {crumb.label}
              </Link>
              {index < breadcrumbs.length - 1 && <span>›</span>}
            </div>
          ))}
        </div>
      )}

      {/* Back Button (alternative to breadcrumbs) */}
      {backHref && !breadcrumbs && (
        <Link href={backHref}>
          <Button variant="ghost" size="sm" className="-ml-2 gap-1.5 text-muted-foreground">
            <ArrowLeft className="h-4 w-4" />
            {backLabel || 'Back'}
          </Button>
        </Link>
      )}

      {/* Main Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        {/* Left: Icon + Title + Badges */}
        <div className="flex items-start gap-3 min-w-0 flex-1">
          {icon && (
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary flex-shrink-0 mt-1">
              {icon}
            </div>
          )}

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <h1 className="text-2xl font-semibold tracking-tight truncate">{title}</h1>
              {badges && badges.length > 0 && (
                <>
                  {badges.map((badge, index) => (
                    <Badge key={index} variant={badge.variant} className={badge.className}>
                      {badge.label}
                    </Badge>
                  ))}
                </>
              )}
            </div>

            {subtitle && <p className="text-sm text-muted-foreground">{subtitle}</p>}
          </div>
        </div>

        {/* Right: Actions */}
        {(primaryActions.length > 0 || secondaryActions.length > 0) && (
          <div className="flex items-center gap-2 flex-shrink-0">
            {primaryActions.map((action, index) => (
              <Button
                key={index}
                variant={action.variant || 'outline'}
                size={action.size || 'sm'}
                onClick={action.onClick}
                disabled={action.disabled || action.loading}
              >
                {action.icon}
                {action.label}
              </Button>
            ))}

            {secondaryActions.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm">
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {secondaryActions.map((action, index) => (
                    <div key={index}>
                      <DropdownMenuItem onClick={action.onClick} disabled={action.disabled}>
                        {action.icon}
                        <span className="ml-2">{action.label}</span>
                      </DropdownMenuItem>
                      {index < secondaryActions.length - 1 && <DropdownMenuSeparator />}
                    </div>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
