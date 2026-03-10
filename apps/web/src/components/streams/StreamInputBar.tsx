'use client';

import { useRef, useCallback, useState, type KeyboardEvent } from 'react';
import { ArrowUp, Square } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import { ModuleSelector } from './ModuleSelector';
import type { Module, ModuleAction } from './ModuleActionMenu';

export function StreamInputBar() {
  const { activeStream, sendMessage, isStreaming } = useStreams();
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [hasText, setHasText] = useState(false);

  const lastAssistantMsg = activeStream?.messages.filter((m) => m.role === 'assistant').at(-1);
  const suggestions =
    !isStreaming && lastAssistantMsg?.suggestions ? [...new Set(lastAssistantMsg.suggestions)] : [];

  const handleSend = useCallback(() => {
    const text = textareaRef.current?.value.trim();
    if (!text || isStreaming) return;
    if (textareaRef.current) {
      textareaRef.current.value = '';
      textareaRef.current.style.height = 'auto';
      setHasText(false);
    }
    sendMessage(text);
  }, [isStreaming, sendMessage]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleSendText = useCallback(
    (text: string, moduleHint?: { module: string; action: string }) => {
      if (isStreaming) return;
      sendMessage(text, moduleHint as any);
    },
    [isStreaming, sendMessage]
  );

  const handleActionSelect = useCallback(
    (mod: Module, action: ModuleAction) => {
      handleSendText(action.prompt, { module: mod.id, action: action.id });
    },
    [handleSendText]
  );

  return (
    <div className="shrink-0 border-t border-border/60 bg-background">
      {/* Suggestion chips */}
      {suggestions.length > 0 && (
        <div className="flex flex-wrap gap-1.5 px-3 pt-2.5 pb-1">
          {suggestions.map((s) => (
            <button
              key={s}
              onClick={() => handleSendText(s)}
              className={cn(
                'rounded-full border border-primary/20 bg-primary/5 px-2.5 py-1',
                'text-[11px] font-medium text-primary',
                'transition-colors hover:border-primary/40 hover:bg-primary/10',
                'active:scale-95'
              )}
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {/* Input + send button */}
      <div className="px-3 pt-2 pb-1.5">
        <div
          className={cn(
            'flex items-end gap-2 rounded-xl border border-border/60 bg-background px-3 py-2',
            'transition-all duration-150 focus-within:border-primary/40 focus-within:ring-1 focus-within:ring-primary/10'
          )}
        >
          <textarea
            ref={textareaRef}
            rows={1}
            placeholder="Type a message or pick an action..."
            disabled={isStreaming}
            onKeyDown={handleKeyDown}
            className={cn(
              'flex-1 resize-none bg-transparent text-[13px] leading-relaxed outline-none',
              'placeholder:text-muted-foreground/50',
              'max-h-[96px] overflow-y-auto scrollbar-thin',
              'disabled:cursor-not-allowed disabled:opacity-50'
            )}
            style={{ minHeight: '24px' }}
            onInput={(e) => {
              const el = e.currentTarget;
              el.style.height = 'auto';
              el.style.height = `${Math.min(el.scrollHeight, 96)}px`;
              setHasText(el.value.trim().length > 0);
            }}
          />
          {isStreaming ? (
            <button
              aria-label="Stop generating"
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                'bg-destructive/10 text-destructive',
                'transition-all duration-150 hover:bg-destructive/20 active:scale-95'
              )}
            >
              <Square className="h-3 w-3" fill="currentColor" />
            </button>
          ) : (
            <button
              onClick={handleSend}
              aria-label="Send message"
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                'bg-primary text-primary-foreground',
                'transition-all duration-150',
                'hover:bg-primary/90 active:scale-95',
                !hasText && 'opacity-0 pointer-events-none'
              )}
            >
              <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          )}
        </div>
      </div>

      {/* Module selector — pinned at the very bottom */}
      <div className="px-3 pb-2.5 pt-1">
        <ModuleSelector
          onActionSelect={handleActionSelect}
          activeModuleId={activeStream?.moduleContext?.module}
        />
      </div>
    </div>
  );
}
