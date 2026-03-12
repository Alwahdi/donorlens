'use client';

import { useEffect, useRef, useCallback, useState, type KeyboardEvent } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import {
  Sparkles,
  MessageSquare,
  Users,
  BarChart3,
  Mail,
  Search,
  TrendingUp,
  ArrowUp,
  LayoutDashboard,
  Heart,
  Brain,
  Target,
  Filter,
  PanelLeftClose,
  PanelLeft,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useStreamPanel } from '@/providers/StreamPanelProvider';
import { useStreamContext } from '@/hooks/useStreamContext';
import { StreamMessage } from '@/components/streams/StreamMessage';
import { StreamAgentTimeline } from '@/components/streams/StreamAgentTimeline';
import { ConversationSidebar } from '@/components/streams/ConversationSidebar';
import { QuotaWarningBanner } from '@/components/streams/QuotaWarningBanner';
import { useCurrentUser } from '@/hooks/useAuth';
import { containerVariants, itemVariants } from '@/lib/motion';

const CAPABILITIES = [
  {
    icon: Users,
    title: 'Donor Intelligence',
    description:
      'Search donors, analyze patterns, predict behavior, and get actionable recommendations.',
    prompt: 'Show me my top 10 donors this month with their giving trends',
    color: 'text-primary',
    gradient: 'from-primary/10 to-primary/5',
  },
  {
    icon: BarChart3,
    title: 'Campaign Analytics',
    description:
      'Track performance, forecast outcomes, and get optimization suggestions in real time.',
    prompt: 'Analyze our active campaigns and suggest improvements',
    color: 'text-violet-600 dark:text-violet-400',
    gradient: 'from-violet-500/10 to-violet-500/5',
  },
  {
    icon: Mail,
    title: 'Smart Outreach',
    description: 'Draft personalized emails, thank-yous, and re-engagement campaigns instantly.',
    prompt: 'Draft a personalized thank-you email for our top donor this month',
    color: 'text-emerald-600 dark:text-emerald-400',
    gradient: 'from-emerald-500/10 to-emerald-500/5',
  },
  {
    icon: Brain,
    title: 'Predictive Insights',
    description:
      'Forecast donor behavior, identify at-risk relationships, and surface hidden opportunities.',
    prompt: 'Find donors at risk of lapsing and suggest retention strategies',
    color: 'text-amber-600 dark:text-amber-400',
    gradient: 'from-amber-500/10 to-amber-500/5',
  },
];

const QUICK_PROMPTS = [
  { text: 'Show me donation trends this quarter', icon: TrendingUp },
  { text: 'Draft a re-engagement email for lapsed donors', icon: Mail },
  { text: 'Build a segment of major gift prospects', icon: Filter },
  { text: "What's our donor retention rate?", icon: Target },
  { text: 'Compare campaign performance year-over-year', icon: BarChart3 },
  { text: 'Find donors who increased their giving', icon: Search },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function StreamFullPage() {
  const { chat, loadConversation, startNewConversation } = useStreamPanel();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [quotaDismissed, setQuotaDismissed] = useState(false);
  const pageContext = useStreamContext();
  const {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    conversationId,
    sendMessage,
    suggestions,
    pendingAction,
    confirmAction,
    rejectAction,
    retryLastMessage,
    quotaWarning,
  } = chat;

  const { data: user } = useCurrentUser();
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0 && !streamingText && activeToolCalls.length === 0;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, activeToolCalls]);

  const handleSendWithContext = useCallback(
    (text: string) => {
      sendMessage(text, {
        pagePath: pageContext.pagePath,
        entityType: pageContext.entityType,
        entityId: pageContext.entityId ?? undefined,
      });
    },
    [sendMessage, pageContext]
  );

  const handleSend = useCallback(() => {
    const text = textareaRef.current?.value.trim();
    if (!text || isStreaming) return;
    if (textareaRef.current) {
      textareaRef.current.value = '';
      textareaRef.current.style.height = 'auto';
    }
    handleSendWithContext(text);
  }, [isStreaming, handleSendWithContext]);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend]
  );

  const isLastMessageError =
    messages.length > 0 &&
    (messages[messages.length - 1].content.startsWith('Error:') ||
      messages[messages.length - 1].content === 'Something went wrong. Please try again.');

  return (
    <motion.div
      className="flex h-full"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Mobile sidebar overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px] md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left sidebar — conversation history */}
      <motion.aside
        variants={itemVariants}
        className={cn(
          'shrink-0 flex-col border-r border-border/40',
          'transition-[width] duration-200 ease-out',
          sidebarOpen
            ? 'fixed inset-y-0 left-0 z-50 flex w-72 bg-background shadow-xl md:relative md:z-auto md:shadow-none'
            : 'hidden md:flex w-0 overflow-hidden border-r-0'
        )}
      >
        {sidebarOpen && (
          <div className="flex h-full flex-col">
            {/* Sidebar header */}
            <div className="flex h-13 shrink-0 items-center justify-between border-b border-border/60 px-4">
              <div className="flex items-center gap-2.5">
                <div className="relative">
                  <div
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-violet-500 to-violet-600 shadow-sm shadow-violet-500/20',
                      isStreaming && 'animate-orb-think'
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5 text-white" />
                  </div>
                  {isStreaming && (
                    <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border-2 border-background bg-emerald-400" />
                  )}
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-foreground">Stream</p>
                  <p className="text-[10px] text-muted-foreground">AI co-pilot</p>
                </div>
              </div>
              <button
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
              >
                <PanelLeftClose className="h-4 w-4" />
              </button>
            </div>

            {/* Conversation list */}
            <ConversationSidebar
              activeConversationId={conversationId}
              onSelectConversation={(id) => {
                loadConversation(id);
                if (window.innerWidth < 768) setSidebarOpen(false);
              }}
              onNewConversation={() => {
                startNewConversation();
                if (window.innerWidth < 768) setSidebarOpen(false);
              }}
              className="flex-1 min-h-0"
            />

            {/* Footer */}
            <div className="shrink-0 border-t border-border/40 p-3">
              <Link
                href="/dashboard"
                className={cn(
                  'flex items-center gap-2.5 rounded-lg px-3 py-2',
                  'text-[12px] font-medium text-muted-foreground',
                  'transition-colors hover:bg-accent hover:text-foreground'
                )}
              >
                <LayoutDashboard className="h-4 w-4" />
                Go to Dashboard
              </Link>
            </div>
          </div>
        )}
      </motion.aside>

      {/* Main chat area */}
      <motion.div variants={itemVariants} className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex h-13 shrink-0 items-center justify-between border-b border-border/60 px-6">
          <div className="flex items-center gap-2.5">
            {!sidebarOpen && (
              <button
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="mr-1 hidden h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground md:flex"
              >
                <PanelLeft className="h-4 w-4" />
              </button>
            )}
            <button
              onClick={() => setSidebarOpen((prev) => !prev)}
              aria-label="Toggle history"
              className="mr-1 flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground md:hidden"
            >
              <PanelLeft className="h-4 w-4" />
            </button>
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            <span className="text-[13px] font-medium text-foreground">
              {conversationId ? 'Active conversation' : 'New conversation'}
            </span>
            {isStreaming && (
              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                </span>
                thinking
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {conversationId && (
              <div className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-medium text-emerald-600 dark:text-emerald-400">
                  Connected
                </span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-[12px] font-medium text-muted-foreground">DonorLens</span>
            </div>
          </div>
        </div>

        {/* Quota warning */}
        {quotaWarning && !quotaDismissed && (
          <QuotaWarningBanner message={quotaWarning} onDismiss={() => setQuotaDismissed(true)} />
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin min-h-0">
          {isEmpty ? (
            <div className="flex h-full flex-col items-center justify-center gap-8 py-8">
              {/* Hero */}
              <div className="flex flex-col items-center gap-4 text-center">
                <div className="relative">
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500/20 via-primary/10 to-blue-500/20 ring-1 ring-primary/10">
                    <Sparkles className="h-8 w-8 text-primary" />
                  </div>
                  <div className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 ring-2 ring-background">
                    <span className="text-[9px] font-bold text-white">AI</span>
                  </div>
                </div>
                <div>
                  <h2 className="text-[20px] font-semibold tracking-tight text-foreground">
                    {getGreeting()}, {firstName}
                  </h2>
                  <p className="mt-1 max-w-md text-[13px] leading-relaxed text-muted-foreground">
                    I can analyze your donors, forecast campaigns, draft outreach, and surface
                    insights from your data in real time.
                  </p>
                </div>
              </div>

              {/* Capability cards */}
              <div className="grid w-full max-w-2xl grid-cols-2 gap-3">
                {CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <button
                      key={cap.title}
                      onClick={() => handleSendWithContext(cap.prompt)}
                      className={cn(
                        'group flex items-start gap-3 rounded-xl border border-border/40 p-4 text-left',
                        'transition-all duration-150 hover:border-primary/20 hover:shadow-sm',
                        `bg-gradient-to-br ${cap.gradient}`
                      )}
                    >
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-background/80 ring-1 ring-border/30">
                        <Icon className={cn('h-4 w-4', cap.color)} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-[13px] font-semibold text-foreground">{cap.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                          {cap.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quick prompt pills */}
              <div className="flex w-full max-w-2xl flex-wrap justify-center gap-2">
                {QUICK_PROMPTS.map((prompt) => {
                  const Icon = prompt.icon;
                  return (
                    <button
                      key={prompt.text}
                      onClick={() => handleSendWithContext(prompt.text)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border border-border/40 px-3 py-1.5',
                        'text-[11px] font-medium text-muted-foreground',
                        'transition-all duration-150 hover:border-primary/30 hover:bg-primary/5 hover:text-foreground'
                      )}
                    >
                      <Icon className="h-3 w-3" />
                      {prompt.text}
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col gap-4">
              {messages.map((msg, idx) => (
                <div key={msg.id}>
                  <StreamMessage message={msg} conversationId={conversationId} />
                  {idx === messages.length - 1 && msg.content.startsWith('Error:') && (
                    <button
                      onClick={retryLastMessage}
                      className="mt-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      Retry
                    </button>
                  )}
                </div>
              ))}

              {/* Generic error retry */}
              {isLastMessageError &&
                !messages[messages.length - 1].content.startsWith('Error:') && (
                  <button
                    onClick={retryLastMessage}
                    className="mt-1 text-[11px] font-medium text-primary hover:text-primary/80 transition-colors"
                  >
                    Retry
                  </button>
                )}

              {/* Active agent timeline */}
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
                  className="max-w-[85%] rounded-2xl rounded-bl-sm bg-muted/60 px-4 py-3 text-[13px] leading-relaxed text-foreground"
                >
                  {streamingText}
                  <span className="ml-0.5 inline-block h-4 w-[3px] rounded-full bg-primary align-middle animate-[blink_1s_step-end_infinite]" />
                </motion.div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Suggestions */}
        <AnimatePresence>
          {suggestions.length > 0 && !isStreaming && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="shrink-0 border-t border-border/40 px-6 py-2.5"
            >
              <div className="mx-auto flex max-w-2xl flex-wrap gap-1.5">
                {suggestions.map((s, i) => (
                  <motion.button
                    key={s}
                    initial={{ opacity: 0, scale: 0.9, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.2, delay: i * 0.06, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => handleSendWithContext(s)}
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
        {pendingAction && (
          <div
            role="alertdialog"
            aria-label="Action confirmation required"
            className="shrink-0 border-t border-amber-500/30 bg-amber-500/5 px-6 py-3"
          >
            <div className="mx-auto max-w-2xl">
              <p className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                Confirmation Required
              </p>
              <p className="text-[12px] text-foreground/80 mb-2">{pendingAction.summary}</p>
              <div className="flex gap-2">
                <button
                  onClick={confirmAction}
                  className="rounded-md bg-primary px-3 py-1.5 text-[11px] font-medium text-primary-foreground transition-colors hover:bg-primary/90"
                >
                  Approve
                </button>
                <button
                  onClick={rejectAction}
                  className="rounded-md border border-border px-3 py-1.5 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-accent"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Input area */}
        <div className="shrink-0 border-t border-border/60 p-4">
          <div className="mx-auto max-w-2xl">
            <div
              className={cn(
                'flex items-end gap-3 rounded-xl border border-border/60 bg-background px-4 py-3',
                'transition-all duration-150 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10'
              )}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                placeholder="Ask anything about your donors or campaigns..."
                disabled={isStreaming}
                onKeyDown={handleKeyDown}
                className={cn(
                  'flex-1 resize-none bg-transparent text-[14px] leading-relaxed outline-none',
                  'placeholder:text-muted-foreground/40',
                  'max-h-[160px] overflow-y-auto scrollbar-thin',
                  'disabled:cursor-not-allowed disabled:opacity-50'
                )}
                style={{ minHeight: '28px' }}
                onInput={(e) => {
                  const el = e.currentTarget;
                  el.style.height = 'auto';
                  el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
                }}
              />
              <button
                onClick={handleSend}
                disabled={isStreaming}
                aria-label="Send message"
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  'bg-primary text-primary-foreground',
                  'transition-all duration-150',
                  'hover:bg-primary/90 active:scale-95',
                  'disabled:cursor-not-allowed disabled:opacity-40'
                )}
              >
                <ArrowUp className="h-4 w-4" strokeWidth={2.5} />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground/40">
              Enter to send · Shift+Enter for newline · Connected to live CRM data
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
