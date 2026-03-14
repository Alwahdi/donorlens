'use client';

import { useEffect, useRef, useCallback, useState, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Sparkles,
  X,
  Trash2,
  ArrowUp,
  History,
  Users,
  Mail,
  BarChart3,
  Brain,
  Search,
  TrendingUp,
} from 'lucide-react';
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
  { text: 'Show me top donors this month', category: 'data', icon: Users },
  { text: 'Draft a thank-you email for recent donors', category: 'action', icon: Mail },
  { text: 'What campaigns are currently active?', category: 'data', icon: BarChart3 },
  { text: 'Analyze our donor retention rate', category: 'insight', icon: Brain },
  { text: 'Find donors at risk of lapsing', category: 'insight', icon: Search },
  { text: "Summarize this week's fundraising performance", category: 'data', icon: TrendingUp },
];

const CATEGORY_COLORS: Record<string, { border: string; bg: string; icon: string; glow: string }> =
  {
    data: {
      border: 'border-sky-500/15',
      bg: 'bg-sky-500/[0.04]',
      icon: 'text-sky-400',
      glow: 'group-hover:shadow-sky-500/10',
    },
    action: {
      border: 'border-rose-500/15',
      bg: 'bg-rose-500/[0.04]',
      icon: 'text-rose-400',
      glow: 'group-hover:shadow-rose-500/10',
    },
    insight: {
      border: 'border-violet-500/15',
      bg: 'bg-violet-500/[0.04]',
      icon: 'text-violet-400',
      glow: 'group-hover:shadow-violet-500/10',
    },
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
            transition={{ duration: 0.25 }}
            className="fixed inset-0 z-40 bg-black/30 backdrop-blur-[3px]"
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
            'bg-[hsl(222,55%,4%)]/[0.97] backdrop-blur-2xl',
            'shadow-[inset_1px_0_0_0_rgba(255,255,255,0.06),-8px_0_40px_rgba(0,0,0,0.4)]',
            'transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]',
            isOpen ? 'translate-x-0' : 'translate-x-full'
          )}
        >
          {/* Ambient glow — top-right corner */}
          <div className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-violet-600/[0.07] blur-[80px]" />
          <div className="pointer-events-none absolute -left-10 top-1/3 h-40 w-40 rounded-full bg-sky-600/[0.04] blur-[60px]" />

          {/* Header */}
          <div className="relative z-10 flex h-14 shrink-0 items-center justify-between px-4">
            {/* Subtle bottom border with gradient */}
            <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/[0.08] to-transparent" />

            <div className="flex items-center gap-3">
              {/* Brand mark */}
              <div className="relative">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 via-violet-600 to-indigo-600 shadow-lg shadow-violet-500/20 ring-1 ring-white/10">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                {isStreaming && (
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-40" />
                    <span className="relative inline-flex h-3 w-3 rounded-full border-[1.5px] border-[hsl(222,55%,4%)] bg-emerald-400" />
                  </span>
                )}
              </div>
              <div className="flex flex-col">
                <span className="text-[14px] font-semibold tracking-tight text-white/90">
                  Stream
                </span>
                <AnimatePresence mode="wait">
                  {isStreaming ? (
                    <motion.span
                      key="streaming"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -2 }}
                      className="flex items-center gap-1.5 text-[10px] text-emerald-400/80"
                    >
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      </span>
                      thinking
                    </motion.span>
                  ) : (
                    <motion.span
                      key="ready"
                      initial={{ opacity: 0, y: 2 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -2 }}
                      className="text-[10px] text-white/30"
                    >
                      AI Assistant
                    </motion.span>
                  )}
                </AnimatePresence>
              </div>
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => setShowHistory((prev) => !prev)}
                aria-label="Conversation history"
                className={cn(
                  'flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150',
                  showHistory
                    ? 'bg-white/10 text-white/80'
                    : 'text-white/30 hover:bg-white/[0.06] hover:text-white/60'
                )}
              >
                <History className="h-4 w-4" />
              </button>
              {conversationId && (
                <button
                  onClick={clearConversation}
                  aria-label="Clear conversation"
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-all duration-150 hover:bg-white/[0.06] hover:text-white/60"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
              <button
                onClick={closePanel}
                aria-label="Close Stream"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-white/30 transition-all duration-150 hover:bg-white/[0.06] hover:text-white/60"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Context badge */}
          {pageContext.isDetailPage && (
            <div className="relative z-10 shrink-0 px-4 py-2">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/[0.05] px-2.5 py-1 ring-1 ring-white/[0.06]">
                <span className="h-1.5 w-1.5 rounded-full bg-violet-400" />
                <span className="text-[10px] font-medium text-white/50">
                  <span className="capitalize text-white/70">{pageContext.entityType}</span>
                  {pageContext.entityId && (
                    <span className="ml-1 font-mono text-[9px] text-white/30">
                      {pageContext.entityId.slice(0, 8)}
                    </span>
                  )}
                </span>
              </div>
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
              className="relative z-10 flex-1 overflow-y-auto px-4 py-4 scrollbar-thin min-h-0"
            >
              {isEmpty ? (
                <div className="flex h-full flex-col items-center justify-center">
                  {/* Empty state hero */}
                  <div className="flex flex-col items-center gap-4 text-center mb-8">
                    {/* Animated orb */}
                    <motion.div
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
                      className="relative"
                    >
                      {/* Outer glow ring */}
                      <div className="absolute inset-0 -m-3 rounded-3xl bg-violet-500/[0.08] blur-xl" />
                      <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 via-violet-600/15 to-indigo-600/20 ring-1 ring-white/[0.08] backdrop-blur-sm">
                        <Sparkles className="h-7 w-7 text-violet-300" />
                        {/* AI badge */}
                        <div className="absolute -bottom-1.5 -right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-gradient-to-br from-emerald-400 to-emerald-500 shadow-lg shadow-emerald-500/30 ring-2 ring-[hsl(222,55%,4%)]">
                          <span className="text-[8px] font-bold text-white">AI</span>
                        </div>
                      </div>
                    </motion.div>

                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <p className="text-[15px] font-semibold text-white/90">
                        What can I help with?
                      </p>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-white/40">
                        I can analyze donors, draft emails, forecast campaigns,
                        <br />
                        and surface insights from your data.
                      </p>
                    </motion.div>
                  </div>

                  {/* Suggested prompts — premium cards */}
                  <div className="flex w-full flex-col gap-1.5">
                    {SUGGESTED_PROMPTS.map((prompt, i) => {
                      const colors = CATEGORY_COLORS[prompt.category] ?? CATEGORY_COLORS.data;
                      const Icon = prompt.icon;
                      return (
                        <motion.button
                          key={prompt.text}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{
                            duration: 0.35,
                            delay: 0.2 + i * 0.05,
                            ease: [0.16, 1, 0.3, 1],
                          }}
                          onClick={() => handleSuggestion(prompt.text)}
                          className={cn(
                            'group flex w-full items-center gap-3 rounded-xl border px-3.5 py-3 text-left',
                            'transition-all duration-200',
                            'hover:shadow-lg hover:-translate-y-[1px]',
                            colors.border,
                            colors.bg,
                            colors.glow
                          )}
                        >
                          <div
                            className={cn(
                              'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                              'bg-white/[0.04] ring-1 ring-white/[0.06]',
                              'transition-colors duration-200 group-hover:bg-white/[0.08]'
                            )}
                          >
                            <Icon className={cn('h-3.5 w-3.5', colors.icon)} />
                          </div>
                          <span className="text-[12.5px] font-medium text-white/60 transition-colors duration-200 group-hover:text-white/85">
                            {prompt.text}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  {messages.map((msg, idx) => (
                    <div key={msg.id}>
                      <StreamMessage message={msg} conversationId={conversationId} />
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

                  <AnimatePresence>
                    {isStreaming && !streamingText && activeToolCalls.length === 0 && (
                      <ThinkingIndicator key="thinking" />
                    )}
                  </AnimatePresence>

                  {activeToolCalls.length > 0 && (
                    <motion.div
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                    >
                      <StreamAgentTimeline toolCalls={activeToolCalls} isStreaming={isStreaming} />
                    </motion.div>
                  )}

                  {streamingText && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                      className="max-w-[85%] rounded-2xl rounded-bl-sm bg-white/[0.06] px-3.5 py-2.5 text-[13px] leading-relaxed text-white/85 ring-1 ring-white/[0.04]"
                    >
                      {streamingText}
                      <span className="ml-0.5 inline-block h-4 w-[3px] rounded-full bg-violet-400 align-middle animate-[blink_1s_step-end_infinite]" />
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
                className="relative z-10 shrink-0 px-4 py-2.5"
              >
                <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
                <div className="flex flex-wrap gap-1.5">
                  {chat.suggestions.map((s, i) => (
                    <motion.button
                      key={s}
                      initial={{ opacity: 0, scale: 0.9, y: 4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSuggestion(s)}
                      className="rounded-full bg-violet-500/[0.08] px-3 py-1.5 text-[11px] font-medium text-violet-300/80 ring-1 ring-violet-500/15 transition-all duration-150 hover:bg-violet-500/[0.14] hover:text-violet-200 hover:ring-violet-500/25 hover:shadow-sm hover:shadow-violet-500/10 active:scale-95"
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
              className="relative z-10 shrink-0 px-4 py-3"
            >
              <div className="absolute inset-x-0 top-0 h-px bg-amber-500/20" />
              <div className="rounded-xl bg-amber-500/[0.06] p-3 ring-1 ring-amber-500/15">
                <p className="text-[11px] font-semibold text-amber-400 mb-1.5">
                  Confirmation Required
                </p>
                <p className="text-[12px] text-white/60 mb-3">{chat.pendingAction.summary}</p>
                <div className="flex gap-2">
                  <button
                    onClick={chat.confirmAction}
                    className="rounded-lg bg-gradient-to-r from-violet-500 to-violet-600 px-4 py-1.5 text-[11px] font-semibold text-white shadow-sm shadow-violet-500/20 transition-all duration-150 hover:shadow-md hover:shadow-violet-500/30 active:scale-[0.98]"
                  >
                    Approve
                  </button>
                  <button
                    onClick={chat.rejectAction}
                    className="rounded-lg bg-white/[0.05] px-4 py-1.5 text-[11px] font-medium text-white/50 ring-1 ring-white/[0.08] transition-all duration-150 hover:bg-white/[0.08] hover:text-white/70"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Input area */}
          <div className="relative z-10 shrink-0 p-3 pt-0">
            {/* Top separator glow */}
            <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/[0.06] to-transparent" />
            <div className="absolute inset-x-8 -top-8 h-8 bg-gradient-to-t from-[hsl(222,55%,4%)] to-transparent pointer-events-none" />

            <div
              className={cn(
                'flex items-end gap-2 rounded-2xl bg-white/[0.04] px-4 py-3',
                'ring-1 ring-white/[0.08]',
                'transition-all duration-200',
                'focus-within:bg-white/[0.06] focus-within:ring-violet-500/25 focus-within:shadow-lg focus-within:shadow-violet-500/[0.06]'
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
                  'flex-1 resize-none bg-transparent text-[13px] leading-relaxed text-white/85 outline-none',
                  'placeholder:text-white/25',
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
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
                  'bg-gradient-to-r from-violet-500 to-violet-600',
                  'text-white shadow-sm shadow-violet-500/20',
                  'transition-all duration-150',
                  'hover:shadow-md hover:shadow-violet-500/30 hover:from-violet-400 hover:to-violet-500',
                  'active:scale-95',
                  'disabled:cursor-not-allowed disabled:opacity-30 disabled:shadow-none'
                )}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-2 text-center text-[10px] text-white/20">
              Enter to send · Shift+Enter for newline
            </p>
          </div>
        </div>
      </ErrorBoundary>
    </>
  );
}

export { StreamPanelInner as StreamPanel };
