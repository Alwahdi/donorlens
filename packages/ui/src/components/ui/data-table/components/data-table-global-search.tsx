'use client';

import { useState, useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../../../lib/utils';

// ---------------------------------------------------------------------------
// Global search input component with 300ms debounce
// ---------------------------------------------------------------------------

interface DataTableGlobalSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export interface DataTableGlobalSearchHandle {
  focus: () => void;
}

export const DataTableGlobalSearch = forwardRef<
  DataTableGlobalSearchHandle,
  DataTableGlobalSearchProps
>(function DataTableGlobalSearch({ value, onChange, placeholder = 'Search...', className }, ref) {
  const [searchValue, setSearchValue] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  useImperativeHandle(ref, () => ({ focus: () => inputRef.current?.focus() }));

  // Sync local state when controlled value changes externally
  useEffect(() => {
    setSearchValue(value);
  }, [value]);

  // Debounce the onChange callback by 300ms
  useEffect(() => {
    if (searchValue === value) return;
    const timer = setTimeout(() => onChange(searchValue), 300);
    return () => clearTimeout(timer);
  }, [searchValue, onChange, value]);

  const handleClear = () => {
    setSearchValue('');
    onChange('');
  };

  return (
    <div className={cn('relative', className)}>
      <input
        ref={inputRef}
        value={searchValue}
        onChange={(e) => setSearchValue(e.target.value)}
        placeholder={placeholder}
        className="h-8 w-[320px] rounded-lg border border-border/50 bg-transparent px-3 pr-8 text-xs text-foreground placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring/30 focus-visible:border-border"
      />
      {searchValue && (
        <button
          onClick={handleClear}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
});
