'use client';

import { useEffect, useRef, useCallback, useState, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X, Trash2, ArrowUp, Mic, History } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { useStreamContext } from '@/hooks/useStreamContext';
import type { UseStreamChatReturn } from '@/hooks/useStreamChat';
import { StreamMessage } from './StreamMessage';
import { StreamAgentTimeline } from './StreamAgentTimeline';
import { ThinkingIndicator } from './ThinkingIndicator';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { ConversationSidebar } from './ConversationSidebar';
import { QuotaWarningBanner } from './QuotaWarningBanner';
import { reportError } from '@/lib/error-reporting';

const SUGGESTED_PROMPTS = [
  { text: 'Show me top donors this month', category: 'data' },
  { text: 'Draft a thank-you email for recent donors', category: 'action' },
  { text: 'What campaigns are currently active?', category: 'data' },
  { text: 'Analyze our donor retention rate', category: 'insight' },
  { text: 'Find donors at risk of lapsing', category: 'insight' },
  { text: "Summarize this week's fundraising performance", category: 'data' },
];

const CATEGORY_STYLES: Record<string, string> = {
  data: 'border-blue-500/20 hover:border-blue-500/30 hover:bg-blue-500/5',
  action: 'border-rose-500/20 hover:border-rose-500/30 hover:bg-rose-500/5',
  insight: 'border-violet-500/20 hover:border-violet-500/30 hover:bg-violet-500/5',
};

interface StreamPanelInnerProps {
  chat: UseStreamChatReturn;
}

export function StreamPanelInner({ chat }: StreamPanelInnerProps) {
  const { isOpen, closePanel, loadConversation, startNewConversation } = useStreamPanel();
  const [showHistory, setShowHistory] = useState(false);
  const [quotaDismissed, setQuotaDismissed] = useState(false);
  const pageContext = useStreamContext();
  const {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    sendMessage,
    clearConversation,
    conversationId,
    quotaWarning,
  } = chat;

  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, activeToolCalls]);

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
    sendMessage(text, {
      pagePath: pageContext.pagePath,
      entityType: pageContext.entityType,
      entityId: pageContext.entityId ?? undefined,
    });
  }, [isStreaming, sendMessage, pageContext]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const handleSuggestion = useCallback(
    (prompt: string) => {
      sendMessage(prompt, {
        pagePath: pageContext.pagePath,
        entityType: pageContext.entityType,
        entityId: pageContext.entityId ?? undefined,
      });
    },
    [sendMessage, pageContext]
  );

  const isEmpty = messages.length === 0 && !streamingText && activeToolCalls.length === 0;

  return (
    <>
      {/* Backdrop */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px]"
            onClick={closePanel}
          />
        )}
      </AnimatePresence>

      {/* Panel */}
      <ErrorBoundary onError={reportError}>
        <div
          role="dialog"
          aria-label="Stream AI assistant"
          aria-modal="true"
          className={cn(
            'fixed inset-y-0 right-0 z-50 flex w-[440px] flex-col',
            'border-l border-border/60',
            'bg-background/95 backdrop-blur-xl',
            'shadow-2xl shadow-black/20',
            'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            isOpen ? 'translate-x-0' : 'translate-x-full'
          )}
        >
          {/* Header */}
          <div className="flex h-13 shrink-0 items-center justify-between border-b border-border/60 px-4">
            <div className="flex items-center gap-2.5">
              <div className="relative flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-violet-500 to-violet-600 shadow-sm shadow-violet-500/20">
                <Sparkles className="h-3.5 w-3.5 text-white" />
                {isStreaming && (
                  <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-background bg-emerald-400">
                    <span className="absolute inset-0 animate-ping rounded-full bg-emerald-400" />
                  </span>
                )}
              </div>
              <div>
                <span className="text-[14px] font-semibold tracking-tight">Stream</span>
                {isStreaming && (
                  <p className="text-[10px] leading-none text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      </span>
                      thinking
                    </span>
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-0.5">
              <button
                onClick={() => setShowHistory((prev) => !prev)}
                aria-label="Conversation history"
                className={cn(
                  'flex h-7 w-7 items-center justify-center rounded-md transition-colors',
                  showHistory
                    ? 'bg-accent text-foreground'
                    : 'text-muted-foreground/60 hover:bg-accent hover:text-foreground'
                )}
              >
                <History className="h-3.5 w-3.5" />
              </button>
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
                aria-label="Close Stream"
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Context badge */}
          {pageContext.isDetailPage && (
            <div className="shrink-0 border-b border-border/40 bg-muted/20 px-4 py-1.5">
              <p className="text-[10px] text-muted-foreground">
                <span className="font-medium text-foreground/70">Context:</span>{' '}
                <span className="capitalize">{pageContext.entityType}</span>
                {pageContext.entityId && (
                  <span className="ml-1 font-mono text-[9px] text-muted-foreground/60">
                    {pageContext.entityId.slice(0, 8)}
                  </span>
                )}
              </p>
            </div>
          )}

          {/* Quota warning */}
          {quotaWarning && !quotaDismissed && (
            <QuotaWarningBanner message={quotaWarning} onDismiss={() => setQuotaDismissed(true)} />
          )}

          {/* History sidebar or Messages */}
          {showHistory ? (
            <ConversationSidebar
              activeConversationId={conversationId}
              onSelectConversation={(id) => {
                loadConversation(id);
                setShowHistory(false);
              }}
              onNewConversation={() => {
                startNewConversation();
                setShowHistory(false);
              }}
              className="flex-1 min-h-0"
            />
          ) : (
            <div
              aria-live="polite"
              aria-label="AI conversation"
              className="flex-1 overflow-y-auto px-4 py-4 scrollbar-thin min-h-0"
            >
              {isEmpty ? (
                <div className="flex h-full flex-col items-center justify-center gap-6 py-8">
                  {/* Empty state hero */}
                  <div className="flex flex-col items-center gap-3 text-center">
                    <div className="relative">
                      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 via-primary/10 to-blue-500/20 ring-1 ring-primary/10">
                        <Sparkles className="h-7 w-7 text-primary" />
                      </div>
                      <div className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-background">
                        <span className="text-[8px] font-bold text-white">AI</span>
                      </div>
                    </div>
                    <div>
                      <p className="text-[14px] font-semibold text-foreground">
                        What can I help with?
                      </p>
                      <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">
                        I can analyze donors, draft emails, forecast campaigns,
                        <br />
                        and surface insights from your data.
                      </p>
                    </div>
                  </div>

                  {/* Suggested prompts */}
                  <div className="flex w-full flex-col gap-1.5">
                    {SUGGESTED_PROMPTS.map((prompt) => (
                      <button
                        key={prompt.text}
                        onClick={() => handleSuggestion(prompt.text)}
                        className={cn(
                          'w-full rounded-lg border px-3 py-2.5 text-left text-[12px]',
                          'text-muted-foreground transition-all duration-150',
                          CATEGORY_STYLES[prompt.category] ??
                            'border-border/60 hover:border-primary/30 hover:bg-primary/5'
                        )}
                      >
                        {prompt.text}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {messages.map((msg, idx) => (
                    <div key={msg.id}>
                      <StreamMessage message={msg} conversationId={conversationId} />
                      {/* Retry button for error messages */}
                      {idx === messages.length - 1 && msg.content.startsWith('Error:') && (
                        <button
                          onClick={chat.retryLastMessage}
                          className="mt-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  ))}

                  {/* Retry for generic error */}
                  {messages.length > 0 &&
                    messages[messages.length - 1].content ===
                      'Something went wrong. Please try again.' &&
                    !messages[messages.length - 1].content.startsWith('Error:') && (
                      <button
                        onClick={chat.retryLastMessage}
                        className="mt-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors"
                      >
                        Retry
                      </button>
                    )}

                  {/* Thinking indicator */}
                  <AnimatePresence>
                    {isStreaming && !streamingText && activeToolCalls.length === 0 && (
                      <ThinkingIndicator key="thinking" />
                    )}
                  </AnimatePresence>

                  {/* Active agent timeline (in-progress) */}
                  {activeToolCalls.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <StreamAgentTimeline toolCalls={activeToolCalls} isStreaming={isStreaming} />
                    </motion.div>
                  )}

                  {/* Streaming text with animated cursor */}
                  {streamingText && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="max-w-[85%] rounded-2xl rounded-bl-sm bg-muted/60 px-3.5 py-2.5 text-[13px] leading-relaxed text-foreground"
                    >
                      {streamingText}
                      <span className="ml-0.5 inline-block h-4 w-[3px] rounded-full bg-primary align-middle animate-[blink_1s_step-end_infinite]" />
                    </motion.div>
                  )}

                  <div ref={bottomRef} />
                </div>
              )}
            </div>
          )}

          {/* Suggestions */}
          <AnimatePresence>
            {chat.suggestions.length > 0 && !isStreaming && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.2 }}
                className="shrink-0 border-t border-border/40 px-4 py-2"
              >
                <div className="flex flex-wrap gap-1.5">
                  {chat.suggestions.map((s, i) => (
                    <motion.button
                      key={s}
                      initial={{ opacity: 0, scale: 0.9, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSuggestion(s)}
                      className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-medium text-primary transition-all hover:border-primary/40 hover:bg-primary/10 hover:shadow-sm hover:shadow-primary/10 active:scale-95"
                    >
                      {s}
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Pending Confirmation */}
          {chat.pendingAction && (
            <div
              role="alertdialog"
              aria-label="Action confirmation required"
              className="shrink-0 border-t border-amber-500/30 bg-amber-500/5 px-4 py-3"
            >
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                Confirmation Required
              </p>
              <p className="text-[12px] text-foreground/80 mb-2">{chat.pendingAction.summary}</p>
              <div className="flex gap-2">
                <button
                  onClick={chat.confirmAction}
                  className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Approve
                </button>
                <button
                  onClick={chat.rejectAction}
                  className="rounded-md border border-border px-3 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {/* Input area */}
          <div className="shrink-0 border-t border-border/60 p-3">
            <div
              className={cn(
                'flex items-end gap-2 rounded-xl border border-border/60 bg-background px-3 py-2',
                'transition-all duration-150 focus-within:border-primary/40 focus-within:ring-1 focus-within:ring-primary/10'
              )}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                aria-label={
                  pageContext.isDetailPage
                    ? `Ask about this ${pageContext.entityType}`
                    : 'Ask Stream AI'
                }
                placeholder={
                  pageContext.isDetailPage
                    ? `Ask about this ${pageContext.entityType}...`
                    : 'Ask anything...'
                }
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
                <ArrowUp className="h-3.5 w-3.5" strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10px] text-muted-foreground/40">
              Enter to send · Shift+Enter for newline
            </p>
          </div>
        </div>
      </ErrorBoundary>
    </>
  );
}

export { StreamPanelInner as StreamPanel };
