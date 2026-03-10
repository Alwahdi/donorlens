'use client';

import { useState } from 'react';
import type { ContentAssistTone, ContentAssistRecipe } from '@dl/api';
import { useContentAssistMutation } from '@dl/api';
import { useContentAssistStream } from '@/hooks/useContentAssistStream';
import { ToneSelector } from './ToneSelector';
import { VariantPicker } from './VariantPicker';

interface ContentAssistPopoverContentProps {
  recipe: ContentAssistRecipe;
  context: Record<string, unknown>;
  onAccept: (text: string) => void;
  onClose: () => void;
}

export function ContentAssistPopoverContent({
  recipe,
  context,
  onAccept,
  onClose,
}: ContentAssistPopoverContentProps) {
  const [tone, setTone] = useState<ContentAssistTone>(recipe.tones[0] ?? 'professional');
  const [variants, setVariants] = useState<string[]>([]);
  const [activeVariant, setActiveVariant] = useState(0);
  const [generated, setGenerated] = useState(false);

  const mutation = useContentAssistMutation();
  const stream = useContentAssistStream();

  const isT3 = recipe.tier === 3;
  const isLoading = mutation.isPending || stream.isStreaming;
  const error = mutation.error?.message ?? stream.error;

  const handleGenerate = async () => {
    setGenerated(true);
    setVariants([]);
    setActiveVariant(0);

    if (isT3) {
      stream.generate({ recipeId: recipe.id, context, tone });
    } else {
      const numVariants = recipe.id.includes('subject') ? 3 : 1;
      mutation.mutate(
        { recipeId: recipe.id, context, tone, variants: numVariants },
        { onSuccess: (data) => setVariants(data.variants) }
      );
    }
  };

  const displayText = isT3 ? stream.streamingText : (variants[activeVariant] ?? '');

  const handleAccept = () => {
    onAccept(displayText);
    onClose();
  };

  return (
    <div className="flex w-80 flex-col gap-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{recipe.label}</span>
        {recipe.tones.length > 1 && (
          <ToneSelector tones={recipe.tones} value={tone} onChange={setTone} />
        )}
      </div>

      {!generated ? (
        <button
          type="button"
          onClick={handleGenerate}
          className="w-full rounded-md bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          Generate
        </button>
      ) : (
        <>
          {/* Result area */}
          <div className="min-h-[80px] max-h-[200px] overflow-y-auto rounded-md border bg-muted/50 p-3">
            {isLoading && !displayText && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <div className="h-3 w-3 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                Generating...
              </div>
            )}
            {displayText && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{displayText}</p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>

          {/* Variant picker */}
          {variants.length > 1 && (
            <VariantPicker
              variants={variants}
              activeIndex={activeVariant}
              onChange={setActiveVariant}
            />
          )}

          {/* Actions */}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleAccept}
              disabled={!displayText || isLoading}
              className="flex-1 rounded-md bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              Use this
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={isLoading}
              className="rounded-md border px-3 py-1.5 text-sm font-medium text-muted-foreground hover:bg-muted transition-colors disabled:opacity-50"
            >
              Regenerate
            </button>
          </div>
        </>
      )}
    </div>
  );
}
