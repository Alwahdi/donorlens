'use client';

import { useState, useCallback, useMemo } from 'react';

// ---------------------------------------------------------------------------
// (17) Textual filter language with autocomplete hook
// ---------------------------------------------------------------------------

export interface FilterDslSuggestion {
  label: string;
  value: string;
  type: 'column' | 'operator' | 'value';
}

export interface UseFilterDslOptions {
  /** Available column names for autocomplete */
  columnNames?: string[];
  /** Callback when a valid filter expression is parsed */
  onFilterParsed?: (expression: FilterDslExpression) => void;
}

export interface FilterDslExpression {
  column: string;
  operator: string;
  value: string;
}

export interface UseFilterDslReturn {
  input: string;
  setInput: (value: string) => void;
  suggestions: FilterDslSuggestion[];
  parsedExpression: FilterDslExpression | null;
  isValid: boolean;
  apply: () => void;
  clear: () => void;
}

export function useFilterDsl(options: UseFilterDslOptions = {}): UseFilterDslReturn {
  const { columnNames = [] } = options;
  const [input, setInput] = useState('');

  const parsedExpression = useMemo((): FilterDslExpression | null => {
    // Simple parser: "column operator value"
    const parts = input.trim().split(/\s+/);
    if (parts.length < 3) return null;
    const [column, operator, ...rest] = parts;
    const value = rest.join(' ');
    if (!columnNames.includes(column)) return null;
    return { column, operator, value };
  }, [input, columnNames]);

  const suggestions = useMemo((): FilterDslSuggestion[] => {
    const parts = input.trim().split(/\s+/);
    if (parts.length <= 1) {
      const query = parts[0]?.toLowerCase() ?? '';
      return columnNames
        .filter((name) => name.toLowerCase().startsWith(query))
        .map((name) => ({ label: name, value: name, type: 'column' as const }));
    }
    if (parts.length === 2) {
      const operators = ['contains', 'equals', 'starts_with', 'ends_with', 'gt', 'lt', 'between'];
      const query = parts[1].toLowerCase();
      return operators
        .filter((op) => op.startsWith(query))
        .map((op) => ({ label: op, value: op, type: 'operator' as const }));
    }
    return [];
  }, [input, columnNames]);

  const isValid = parsedExpression !== null;

  const apply = useCallback(() => {
    if (parsedExpression) {
      options.onFilterParsed?.(parsedExpression);
      setInput('');
    }
  }, [parsedExpression, options.onFilterParsed]);

  const clear = useCallback(() => setInput(''), []);

  return { input, setInput, suggestions, parsedExpression, isValid, apply, clear };
}
