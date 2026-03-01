'use client';

import { useState } from 'react';
import { Variable } from 'lucide-react';
import { Button } from '@dl/ui/components/ui';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@dl/ui/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';

const MERGE_FIELDS = [
  {
    label: 'Contact',
    fields: [
      { token: '{firstName}', label: 'First Name' },
      { token: '{lastName}', label: 'Last Name' },
      { token: '{email}', label: 'Email' },
      { token: '{totalGiven}', label: 'Total Given' },
      { token: '{lastGiftDate}', label: 'Last Gift Date' },
      { token: '{lastGiftAmount}', label: 'Last Gift Amount' },
    ],
  },
  {
    label: 'Organization',
    fields: [
      { token: '{orgName}', label: 'Organization Name' },
      { token: '{orgEmail}', label: 'Organization Email' },
    ],
  },
] as const;

interface MergeFieldDropdownProps {
  onSelect: (token: string) => void;
  className?: string;
}

export function MergeFieldDropdown({ onSelect, className }: MergeFieldDropdownProps) {
  const [open, setOpen] = useState(false);

  const handleSelect = (token: string) => {
    onSelect(token);
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className={cn('h-7 w-7', className)}
            >
              <Variable className="h-3.5 w-3.5" />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={5}>
          Insert Merge Field
        </TooltipContent>
      </Tooltip>
      <PopoverContent className="w-[220px] p-1" align="start">
        {MERGE_FIELDS.map((group) => (
          <div key={group.label}>
            <p className="px-2 py-1.5 text-[11px] font-medium text-muted-foreground">
              {group.label}
            </p>
            {group.fields.map((field) => (
              <button
                key={field.token}
                type="button"
                className={cn(
                  'flex w-full items-center justify-between rounded-sm px-2 py-1.5 text-[13px]',
                  'hover:bg-muted transition-colors cursor-pointer'
                )}
                onClick={() => handleSelect(field.token)}
              >
                <span className="text-foreground">{field.label}</span>
                <code className="ml-2 rounded bg-muted px-1 py-0.5 text-[10px] text-muted-foreground">
                  {field.token}
                </code>
              </button>
            ))}
          </div>
        ))}
      </PopoverContent>
    </Popover>
  );
}
