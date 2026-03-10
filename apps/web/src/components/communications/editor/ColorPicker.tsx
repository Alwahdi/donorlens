'use client';

import { useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@dl/ui/components/ui/popover';
import { Button, Input } from '@dl/ui/components/ui';
import { Tooltip, TooltipContent, TooltipTrigger } from '@dl/ui/components/ui/tooltip';
import { cn } from '@dl/ui/lib/utils';
import { XCircle } from 'lucide-react';

const PRESET_COLORS = [
  '#000000',
  '#374151',
  '#6B7280',
  '#9CA3AF',
  '#EF4444',
  '#F97316',
  '#EAB308',
  '#22C55E',
  '#14B8A6',
  '#3B82F6',
  '#6366F1',
  '#A855F7',
  '#EC4899',
  '#F43F5E',
  '#0EA5E9',
  '#8B5CF6',
];

interface ColorPickerProps {
  value?: string;
  onChange: (color: string | undefined) => void;
  tooltip: string;
  children: React.ReactNode;
  className?: string;
}

export function ColorPicker({ value, onChange, tooltip, children, className }: ColorPickerProps) {
  const [open, setOpen] = useState(false);
  const [hex, setHex] = useState('');

  const handleSelect = (color: string) => {
    onChange(color);
    setOpen(false);
  };

  const handleClear = () => {
    onChange(undefined);
    setOpen(false);
  };

  const handleHexSubmit = () => {
    const trimmed = hex.trim();
    if (/^#?[0-9a-fA-F]{3,8}$/.test(trimmed)) {
      const color = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
      handleSelect(color);
      setHex('');
    }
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
              className={cn('h-7 w-7 relative', className)}
            >
              {children}
              {value && (
                <span
                  className="absolute bottom-0.5 left-1/2 -translate-x-1/2 h-0.5 w-3.5 rounded-full"
                  style={{ backgroundColor: value }}
                />
              )}
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent side="bottom" sideOffset={5}>
          {tooltip}
        </TooltipContent>
      </Tooltip>
      <PopoverContent className="w-[200px] p-2" align="start">
        <div className="grid grid-cols-8 gap-1">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              type="button"
              className={cn(
                'h-5 w-5 rounded-sm border border-border/40 transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-ring',
                value === color && 'ring-1 ring-ring ring-offset-1'
              )}
              style={{ backgroundColor: color }}
              onClick={() => handleSelect(color)}
            />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-1 border-t border-border/40 pt-2">
          <Input
            className="h-6 flex-1 px-1.5 text-[11px] font-mono"
            placeholder="#hex"
            value={hex}
            onChange={(e) => setHex(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleHexSubmit()}
          />
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6"
            onClick={handleClear}
            title="Clear color"
          >
            <XCircle className="h-3 w-3" />
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
