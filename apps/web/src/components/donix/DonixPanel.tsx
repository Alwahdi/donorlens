'use client';

import { useEffect, useRef, useCallback, type KeyboardEvent } from 'react';
import { Sparkles, X, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDonix } from '@/providers/DonixProvider';
import type { UseDonixChatReturn } from '@/hooks/useDonixChat';
import { DonixMessage } from './DonixMessage';
import { DonixToolChip } from './DonixToolChip';

const SUGGESTED_PROMPTS = [
  'Show me top donors this month',
  'Draft a thank-you email for recent donors',
  'What campaigns are currently active?',
  'Analyze our donor retention rate',
];

interface DonixPanelInnerProps {
  chat: UseDonixChatReturn;
}

export function DonixPanelInner({ chat }: DonixPanelInnerProps) {
  const { isOpen, closePanel } = useDonix();
  const {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    sendMessage,
    clearConversation,
    conversationId,
  } = chat;

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom on new content
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, activeToolCalls]);

  // Focus textarea when panel opens
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [isOpen]);

  const handleSend = useCallback(() => {
    const text = textareaRef.current?.value.trim();
    if (!text || isStreaming) return;
    if (textareaRef.current) {
      textareaRef.current.value = '';
      textareaRef.current.style.height = 'auto';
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

  const isEmpty = messages.length === 0 && !streamingText && activeToolCalls.length === 0;

  return (
    <>
      {/* Backdrop */}
      {isOpen && (
        <div className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[1px]" onClick={closePanel} />
      )}

      {/* Panel */}
      <div
        className={cn(
          'fixed inset-y-0 right-0 z-50 flex w-[420px] flex-col',
          'border-l border-border/60',
          'bg-background/95 backdrop-blur-xl',
          'shadow-2xl shadow-black/20',
          'transition-transform duration-300 ease-out',
          isOpen ? 'translate-x-0' : 'translate-x-full'
        )}
      >
        {/* Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/60 px-4">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-primary to-primary/60">
              <Sparkles className="h-3.5 w-3.5 text-primary-foreground" />
            </div>
            <span className="text-[14px] font-semibold tracking-tight">Donix</span>
            {isStreaming && <span className="text-[11px] text-muted-foreground">thinking…</span>}
          </div>
          <div className="flex items-center gap-1">
            {conversationId && (
              <button
                onClick={clearConversation}
                aria-label="Clear conversation"
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              onClick={closePanel}
              aria-label="Close Donix"
              className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin">
          {isEmpty ? (
            /* Suggested prompts */
            <div className="flex h-full flex-col items-center justify-center gap-6 py-8">
              <div className="flex flex-col items-center gap-2 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5">
                  <Sparkles className="h-6 w-6 text-primary" />
                </div>
                <p className="text-[13px] font-medium text-foreground">How can I help?</p>
                <p className="text-[12px] text-muted-foreground">
                  Ask me about donors, campaigns, or get insights.
                </p>
              </div>
              <div className="flex w-full flex-col gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className={cn(
                      'w-full rounded-lg border border-border/60 px-3 py-2.5 text-left text-[12px]',
                      'text-muted-foreground transition-colors',
                      'hover:border-primary/30 hover:bg-primary/5 hover:text-foreground'
                    )}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-3">
              {messages.map((msg) => (
                <DonixMessage key={msg.id} message={msg} />
              ))}

              {/* Active tool calls (in-progress) */}
              {activeToolCalls.length > 0 && (
                <div className="flex flex-wrap gap-1.5 animate-msg-in">
                  {activeToolCalls.map((tc) => (
                    <DonixToolChip key={tc.id} toolCall={tc} />
                  ))}
                </div>
              )}

              {/* Streaming text with cursor */}
              {streamingText && (
                <div className="animate-msg-in max-w-[85%] rounded-2xl rounded-bl-sm bg-muted/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground">
                  {streamingText}
                  <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-primary align-middle" />
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="shrink-0 border-t border-border/60 p-3">
          <div
            className={cn(
              'flex items-end gap-2 rounded-xl border border-border/60 bg-background px-3 py-2',
              'transition-colors focus-within:border-primary/40'
            )}
          >
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Ask Donix…"
              disabled={isStreaming}
              onKeyDown={handleKeyDown}
              className={cn(
                'flex-1 resize-none bg-transparent text-[13px] leading-relaxed outline-none',
                'placeholder:text-muted-foreground/50',
                'max-h-[120px] overflow-y-auto scrollbar-thin',
                'disabled:cursor-not-allowed disabled:opacity-50'
              )}
              style={{ minHeight: '24px' }}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = 'auto';
                el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
              }}
            />
            <button
              onClick={handleSend}
              disabled={isStreaming}
              aria-label="Send message"
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                'bg-primary text-primary-foreground',
                'transition-all duration-150',
                'hover:bg-primary/90 active:scale-95',
                'disabled:cursor-not-allowed disabled:opacity-40'
              )}
            >
              {/* Up-arrow send icon */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="h-3.5 w-3.5"
              >
                <path d="M3.478 2.405a.75.75 0 00-.926.94l2.432 7.905H13.5a.75.75 0 010 1.5H4.984l-2.432 7.905a.75.75 0 00.926.94 60.519 60.519 0 0018.445-8.986.75.75 0 000-1.218A60.517 60.517 0 003.478 2.405z" />
              </svg>
            </button>
          </div>
          <p className="mt-1.5 text-center text-[10px] text-muted-foreground/40">
            Enter to send · Shift+Enter for newline
          </p>
        </div>
      </div>
    </>
  );
}

/** Convenience re-export for direct usage without the orchestrator */
export { DonixPanelInner as DonixPanel };
