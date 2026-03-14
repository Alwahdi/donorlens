'use client';

import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@dl/ui/components/ui/input';
import { Button } from '@dl/ui/components/ui';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@dl/ui/components/ui/select';
import { DatePicker } from '@dl/ui/components/ui/date-picker';
import type { KanbanFilters as KanbanFiltersType } from './useKanbanState';

interface KanbanFiltersProps {
  filters: KanbanFiltersType;
  onFiltersChange: (filters: KanbanFiltersType) => void;
  onReset: () => void;
  hasActiveFilters: boolean;
  assignees: string[];
}

export function KanbanFilters({
  filters,
  onFiltersChange,
  onReset,
  hasActiveFilters,
  assignees,
}: KanbanFiltersProps) {
  const [searchInput, setSearchInput] = useState(filters.search);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchInput !== filters.search) {
        onFiltersChange({ ...filters, search: searchInput });
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
        <Input
          placeholder="Search tasks..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          className="h-8 w-48 pl-8 text-[13px]"
        />
      </div>

      <Select
        value={filters.priority}
        onValueChange={(v) => onFiltersChange({ ...filters, priority: v as any })}
      >
        <SelectTrigger className="h-8 w-32 text-[13px]">
          <SelectValue placeholder="Priority" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All Priorities</SelectItem>
          <SelectItem value="urgent">Urgent</SelectItem>
          <SelectItem value="high">High</SelectItem>
          <SelectItem value="medium">Medium</SelectItem>
          <SelectItem value="low">Low</SelectItem>
        </SelectContent>
      </Select>

      {assignees.length > 0 && (
        <Select
          value={filters.assignedTo}
          onValueChange={(v) => onFiltersChange({ ...filters, assignedTo: v as any })}
        >
          <SelectTrigger className="h-8 w-36 text-[13px]">
            <SelectValue placeholder="Assignee" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Assignees</SelectItem>
            {assignees.map((a) => (
              <SelectItem key={a} value={a}>
                {a.slice(0, 8)}...
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}

      <DatePicker
        date={filters.dueAfter ? new Date(filters.dueAfter) : undefined}
        onSelect={(d) =>
          onFiltersChange({ ...filters, dueAfter: d ? d.toISOString().slice(0, 10) : '' })
        }
        placeholder="Due after"
        className="h-8 w-32 text-[13px]"
      />

      <DatePicker
        date={filters.dueBefore ? new Date(filters.dueBefore) : undefined}
        onSelect={(d) =>
          onFiltersChange({ ...filters, dueBefore: d ? d.toISOString().slice(0, 10) : '' })
        }
        placeholder="Due before"
        className="h-8 w-32 text-[13px]"
      />

      {hasActiveFilters && (
        <Button variant="ghost" size="sm" className="h-8 text-[12px]" onClick={onReset}>
          <X className="mr-1 h-3 w-3" />
          Clear
        </Button>
      )}
    </div>
  );
}
