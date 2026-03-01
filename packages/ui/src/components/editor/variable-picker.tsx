'use client';

import * as React from 'react';
import type { Editor } from '@tiptap/react';
import { Variable } from 'lucide-react';
import { Button } from '../ui/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '../ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../ui/tooltip';
import { VARIABLE_CATEGORIES } from './variable-extension';
import { cn } from '../../lib/utils';

export interface VariablePickerProps {
  editor: Editor | null;
  className?: string;
}

/**
 * VariablePicker - Searchable popover for inserting merge variables
 *
 * Features:
 * - Searchable list using cmdk Command component
 * - Grouped by category: Contact, Donation, Organization
 * - Inserts variable node into editor on selection
 */
export function VariablePicker({ editor, className }: VariablePickerProps) {
  const [open, setOpen] = React.useState(false);

  const handleSelect = (path: string) => {
    if (!editor) return;

    editor.chain().focus().insertVariable(path).run();
    setOpen(false);
  };

  if (!editor) {
    return null;
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <TooltipProvider delayDuration={300}>
        <Tooltip>
          <TooltipTrigger asChild>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className={cn('h-8 w-8', className)}
              >
                <Variable className="h-4 w-4" />
              </Button>
            </PopoverTrigger>
          </TooltipTrigger>
          <TooltipContent side="bottom" sideOffset={5}>
            Insert Variable
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
      <PopoverContent className="w-[280px] p-0" align="start">
        <Command>
          <CommandInput placeholder="Search variables..." />
          <CommandList>
            <CommandEmpty>No variables found.</CommandEmpty>
            {Object.entries(VARIABLE_CATEGORIES).map(([key, category]) => (
              <CommandGroup key={key} heading={category.label}>
                {category.variables.map((variable) => (
                  <CommandItem
                    key={variable.path}
                    value={`${category.label} ${variable.label}`}
                    onSelect={() => handleSelect(variable.path)}
                    className="cursor-pointer"
                  >
                    <span className="flex-1">{variable.label}</span>
                    <code className="ml-2 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
                      {`{{${variable.path}}}`}
                    </code>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
