'use client';

import { useMemo, useCallback } from 'react';
import type { HighlightRule, RowWithId } from '../types';

// ---------------------------------------------------------------------------
// (9) Rule-based row highlighting hook
// ---------------------------------------------------------------------------

export interface UseRowHighlightingOptions<TData extends RowWithId> {
  /** Set of row IDs to highlight (backward-compat) */
  highlightedRows?: Set<string>;
  /** Rule-based highlighting */
  highlightRules?: HighlightRule<TData>[];
}

export interface UseRowHighlightingReturn<TData extends RowWithId> {
  getRowHighlightClass: (row: TData) => string;
  isHighlighted: (rowId: string) => boolean;
}

export function useRowHighlighting<TData extends RowWithId>(
  options: UseRowHighlightingOptions<TData> = {}
): UseRowHighlightingReturn<TData> {
  const { highlightedRows, highlightRules } = options;

  const getRowHighlightClass = useCallback(
    (row: TData) => {
      const classes: string[] = [];

      // Check ID-based highlights
      if (highlightedRows?.has(String(row.id))) {
        classes.push('bg-primary/10');
      }

      // Check rule-based highlights
      if (highlightRules) {
        for (const rule of highlightRules) {
          if (rule.predicate(row)) {
            classes.push(rule.className);
          }
        }
      }

      return classes.join(' ');
    },
    [highlightedRows, highlightRules]
  );

  const isHighlighted = useMemo(() => {
    return (rowId: string) => highlightedRows?.has(rowId) ?? false;
  }, [highlightedRows]);

  return {
    getRowHighlightClass,
    isHighlighted,
  };
}
