'use client';

import { useState, useMemo } from 'react';
import { Popover, PopoverTrigger, PopoverContent } from '@dl/ui/components/ui/popover';
import { useRecipeListQuery } from '@dl/api';
import { ContentAssistPopoverContent } from './ContentAssistPopover';

interface ContentAssistButtonProps {
  recipeId: string;
  context: Record<string, unknown>;
  onAccept: (text: string) => void;
  className?: string;
  disabled?: boolean;
}

export function ContentAssistButton({
  recipeId,
  context,
  onAccept,
  className,
  disabled,
}: ContentAssistButtonProps) {
  const [open, setOpen] = useState(false);
  const { data: recipes } = useRecipeListQuery();

  const recipe = useMemo(() => recipes?.find((r) => r.id === recipeId), [recipes, recipeId]);

  if (!recipe) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          disabled={disabled}
          title={recipe.label}
          className={`inline-flex items-center justify-center rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-50 ${className ?? ''}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
          </svg>
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-auto p-4">
        <ContentAssistPopoverContent
          recipe={recipe}
          context={context}
          onAccept={onAccept}
          onClose={() => setOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
