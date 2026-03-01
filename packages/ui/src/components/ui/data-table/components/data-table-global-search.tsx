'use client';

import { Search, X } from 'lucide-react';
import { Input } from '../../input';
import { cn } from '../../../../lib/utils';

// ---------------------------------------------------------------------------
// Global search input component
// ---------------------------------------------------------------------------

interface DataTableGlobalSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function DataTableGlobalSearch({
  value,
  onChange,
  placeholder = 'Search...',
  className,
}: DataTableGlobalSearchProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
      <Input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="h-8 pl-8 pr-8 text-xs w-[200px]"
      />
      {value && (
        <button
          onClick={() => onChange('')}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
