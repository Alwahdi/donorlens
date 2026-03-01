'use client';

import { Plus, X, ChevronDown } from 'lucide-react';
import type { FilterGroup, FilterCondition } from '../types';
import { cn } from '../../../../lib/utils';
import { Input } from '../../input';

// ---------------------------------------------------------------------------
// AND/OR filter group builder component
// ---------------------------------------------------------------------------

interface FilterBuilderProps {
  filterGroup: FilterGroup;
  onChange: (group: FilterGroup) => void;
  columnOptions: { id: string; label: string; filterType: string }[];
}

export function FilterBuilder({ filterGroup, onChange, columnOptions }: FilterBuilderProps) {
  const toggleOperator = () => {
    onChange({
      ...filterGroup,
      operator: filterGroup.operator === 'and' ? 'or' : 'and',
    });
  };

  const addCondition = () => {
    if (columnOptions.length === 0) return;
    const newCondition: FilterCondition = {
      id: crypto.randomUUID(),
      columnId: columnOptions[0].id,
      value: { type: 'text', operator: 'contains', value: '' },
    };
    onChange({
      ...filterGroup,
      conditions: [...filterGroup.conditions, newCondition],
    });
  };

  const removeCondition = (index: number) => {
    onChange({
      ...filterGroup,
      conditions: filterGroup.conditions.filter((_, i) => i !== index),
    });
  };

  const updateCondition = (index: number, condition: FilterCondition) => {
    const conditions = [...filterGroup.conditions];
    conditions[index] = condition;
    onChange({ ...filterGroup, conditions });
  };

  return (
    <div className="space-y-2 p-3">
      {/* Operator toggle */}
      <div className="flex items-center gap-2 text-xs">
        <span className="text-muted-foreground">Match</span>
        <button
          className={cn(
            'px-2 py-1 rounded-md font-medium transition-colors',
            'bg-primary/10 text-primary hover:bg-primary/20'
          )}
          onClick={toggleOperator}
        >
          {filterGroup.operator === 'and' ? 'ALL' : 'ANY'}
          <ChevronDown className="inline-block ml-1 h-3 w-3" />
        </button>
        <span className="text-muted-foreground">of the following</span>
      </div>

      {/* Conditions */}
      <div className="space-y-1.5">
        {filterGroup.conditions.map((condition, index) => {
          if ('conditions' in condition) return null; // Skip nested groups for now
          const fc = condition as FilterCondition;
          return (
            <div key={fc.id} className="flex items-center gap-1.5">
              <select
                className="h-8 text-xs rounded border border-border bg-background px-2"
                value={fc.columnId}
                onChange={(e) => updateCondition(index, { ...fc, columnId: e.target.value })}
              >
                {columnOptions.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.label}
                  </option>
                ))}
              </select>
              <Input
                className="h-8 text-xs flex-1"
                placeholder="Value..."
                value={fc.value.type === 'text' ? fc.value.value : ''}
                onChange={(e) =>
                  updateCondition(index, {
                    ...fc,
                    value: { type: 'text', operator: 'contains', value: e.target.value },
                  })
                }
              />
              <button
                className="p-1 min-h-7 rounded text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
                onClick={() => removeCondition(index)}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>

      {/* Add condition */}
      <button
        className="flex items-center gap-1 px-2 py-1 min-h-7 text-xs text-primary hover:bg-primary/10 rounded transition-colors"
        onClick={addCondition}
      >
        <Plus className="h-3 w-3" />
        Add filter
      </button>
    </div>
  );
}
