import { Clock, User } from 'lucide-react';
import { Card, CardContent } from '../ui/card';
import { formatDateTime } from '@dl/shared';
import { cn } from '../../lib/utils';

export interface DetailMetadataProps {
  /** Creation timestamp */
  createdAt: string | Date;

  /** Update timestamp */
  updatedAt?: string | Date;

  /** User who created */
  createdBy?: string;

  /** User who last updated */
  updatedBy?: string;

  /** Additional metadata items */
  extra?: Array<{ label: string; value: string }>;

  /** Custom className */
  className?: string;
}

export function DetailMetadata({
  createdAt,
  updatedAt,
  createdBy,
  updatedBy,
  extra,
  className,
}: DetailMetadataProps) {
  const showUpdated = updatedAt && updatedAt !== createdAt;

  return (
    <Card className={cn('border-dashed', className)}>
      <CardContent className="py-4">
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4" />
            <span>Created {formatDateTime(createdAt)}</span>
          </div>

          {createdBy && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <div className="flex items-center gap-1.5">
                <User className="h-4 w-4" />
                <span>by {createdBy}</span>
              </div>
            </>
          )}

          {showUpdated && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <span>Updated {formatDateTime(updatedAt)}</span>
            </>
          )}

          {updatedBy && showUpdated && (
            <>
              <span className="text-muted-foreground/50">•</span>
              <span>by {updatedBy}</span>
            </>
          )}

          {extra?.map((item, index) => (
            <div key={index} className="flex items-center gap-1.5">
              <span className="text-muted-foreground/50">•</span>
              <span>
                {item.label}: {item.value}
              </span>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
