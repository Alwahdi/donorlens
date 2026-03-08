'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import { Input, type InputProps } from '@dl/ui/components/ui/input';
import { cn } from '@dl/ui/lib/utils';
import { Clock, Sparkles } from 'lucide-react';
import { useFieldHistory } from '@/hooks/useFieldHistory';

interface SmartInputProps extends InputProps {
  /** Unique key for tracking field history, e.g. "donor:city" */
  fieldKey: string;
  /** Extra suggestions to merge with history (e.g. from API data) */
  extraSuggestions?: string[];
  /** Called when a suggestion is picked */
  onSuggestionSelect?: (value: string) => void;
}

export function SmartInput({
  fieldKey,
  extraSuggestions,
  onSuggestionSelect,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  value,
  className,
  ...props
}: SmartInputProps) {
  const { suggest } = useFieldHistory(fieldKey);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const blurTimeoutRef = useRef<ReturnType<typeof setTimeout>>();

  const currentValue = typeof value === 'string' ? value : '';

  const updateSuggestions = useCallback(
    (query: string) => {
      const results = suggest(query, extraSuggestions);
      setSuggestions(results);
      setActiveIndex(-1);
    },
    [suggest, extraSuggestions]
  );

  const selectSuggestion = useCallback(
    (val: string) => {
      onSuggestionSelect?.(val);
      // Trigger a synthetic change event so react-hook-form picks it up
      if (inputRef.current) {
        const nativeInputValueSetter = Object.getOwnPropertyDescriptor(
          window.HTMLInputElement.prototype,
          'value'
        )?.set;
        nativeInputValueSetter?.call(inputRef.current, val);
        inputRef.current.dispatchEvent(new Event('input', { bubbles: true }));
      }
      setOpen(false);
      setSuggestions([]);
    },
    [onSuggestionSelect]
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange?.(e);
      updateSuggestions(e.target.value);
      if (!open) setOpen(true);
    },
    [onChange, updateSuggestions, open]
  );

  const handleFocus = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      onFocus?.(e);
      updateSuggestions(currentValue);
      setOpen(true);
    },
    [onFocus, updateSuggestions, currentValue]
  );

  const handleBlur = useCallback(
    (e: React.FocusEvent<HTMLInputElement>) => {
      // Delay to allow click on suggestion
      blurTimeoutRef.current = setTimeout(() => {
        onBlur?.(e);
        setOpen(false);
      }, 150);
    },
    [onBlur]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      onKeyDown?.(e);
      if (!open || suggestions.length === 0) return;

      switch (e.key) {
        case 'ArrowDown':
          e.preventDefault();
          setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
          break;
        case 'ArrowUp':
          e.preventDefault();
          setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
          break;
        case 'Enter':
          if (activeIndex >= 0 && suggestions[activeIndex]) {
            e.preventDefault();
            selectSuggestion(suggestions[activeIndex]);
          }
          break;
        case 'Escape':
          setOpen(false);
          break;
        case 'Tab':
          if (activeIndex >= 0 && suggestions[activeIndex]) {
            selectSuggestion(suggestions[activeIndex]);
          }
          setOpen(false);
          break;
      }
    },
    [onKeyDown, open, suggestions, activeIndex, selectSuggestion]
  );

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    };
  }, []);

  const showDropdown = open && suggestions.length > 0;

  return (
    <div ref={containerRef} className="relative">
      <Input
        ref={inputRef}
        value={value}
        onChange={handleChange}
        onFocus={handleFocus}
        onBlur={handleBlur}
        onKeyDown={handleKeyDown}
        autoComplete="off"
        className={className}
        {...props}
      />
      {showDropdown && (
        <div className="absolute z-50 mt-1 w-full rounded-lg border border-border/60 bg-popover shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-100">
          <div className="max-h-[180px] overflow-y-auto py-1">
            {suggestions.map((s, i) => {
              const isFromHistory = !extraSuggestions?.includes(s);
              return (
                <button
                  key={s}
                  type="button"
                  className={cn(
                    'flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] transition-colors',
                    i === activeIndex
                      ? 'bg-accent text-accent-foreground'
                      : 'text-foreground hover:bg-accent/50'
                  )}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
                    selectSuggestion(s);
                  }}
                  onMouseEnter={() => setActiveIndex(i)}
                >
                  {isFromHistory ? (
                    <Clock className="h-3 w-3 shrink-0 text-muted-foreground/60" />
                  ) : (
                    <Sparkles className="h-3 w-3 shrink-0 text-primary/60" />
                  )}
                  <span className="truncate">{s}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
