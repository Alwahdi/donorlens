'use client';

import { useState } from 'react';
import { format } from 'date-fns';
import { Copy, Check, Hash, Calendar, User, Clock, Info } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@dl/ui/components/ui/card';
import { cn } from '@dl/ui/lib/utils';

interface MetadataField {
  label: string;
  value: string | null | undefined;
  icon?: React.ReactNode;
  copyable?: boolean;
  mono?: boolean;
}

interface EntityMetadataPanelProps {
  entityId: string;
  entityType: string;
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string | null;
  status?: string | null;
  extra?: MetadataField[];
  className?: string;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="text-muted-foreground/50 hover:text-foreground transition-colors"
    >
      {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
    </button>
  );
}

function formatTs(iso: string | null | undefined): string {
  if (!iso) return '—';
  try {
    return format(new Date(iso), 'MMM d, yyyy · h:mm a');
  } catch {
    return iso;
  }
}

export function EntityMetadataPanel({
  entityId,
  entityType,
  createdAt,
  updatedAt,
  createdBy,
  status,
  extra = [],
  className,
}: EntityMetadataPanelProps) {
  const shortId = entityId.slice(0, 8);

  const fields: MetadataField[] = [
    { label: 'ID', value: shortId, icon: <Hash className="h-3 w-3" />, copyable: true, mono: true },
    { label: 'Type', value: entityType, icon: <Info className="h-3 w-3" /> },
    ...(createdBy ? [{ label: 'Created by', value: createdBy, icon: <User className="h-3 w-3" /> }] : []),
    { label: 'Created', value: formatTs(createdAt), icon: <Calendar className="h-3 w-3" /> },
    ...(updatedAt
      ? [{ label: 'Updated', value: formatTs(updatedAt), icon: <Clock className="h-3 w-3" /> }]
      : []),
    ...extra,
  ];

  return (
    <Card className={cn('border-border/70 shadow-none', className)}>
      <CardHeader className="pb-2">
        <CardTitle className="text-[13px] font-semibold flex items-center gap-1.5">
          <Info className="h-3.5 w-3.5" />
          Metadata
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-0 space-y-0">
        {fields.map((field) => {
          if (!field.value) return null;
          return (
            <div
              key={field.label}
              className="flex items-center justify-between py-1.5 border-b border-border/40 last:border-0"
            >
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                {field.icon}
                {field.label}
              </span>
              <span className="flex items-center gap-1.5">
                <span
                  className={cn(
                    'text-[11px] text-foreground',
                    field.mono && 'font-mono'
                  )}
                >
                  {field.value}
                </span>
                {field.copyable && <CopyButton text={entityId} />}
              </span>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
