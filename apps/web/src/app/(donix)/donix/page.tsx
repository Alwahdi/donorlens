'use client';

import { useEffect, useRef, useCallback, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import {
  Sparkles,
  Plus,
  Trash2,
  MessageSquare,
  Zap,
  Users,
  BarChart3,
  Mail,
  Search,
  TrendingUp,
  ArrowUp,
  LayoutDashboard,
  Heart,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useDonix } from '@/providers/DonixProvider';
import { DonixMessage } from '@/components/donix/DonixMessage';
import { DonixToolChip } from '@/components/donix/DonixToolChip';
import { useCurrentUser } from '@/hooks/useAuth';
import { containerVariants, itemVariants } from '@/lib/motion';

const CAPABILITIES = [
  {
    icon: Users,
    title: 'Donor Insights',
    description: 'Search donors, analyze giving patterns, and get AI-powered insights.',
    prompt: 'Show me top donors this month',
    color: 'text-primary',
  },
  {
    icon: BarChart3,
    title: 'Campaign Stats',
    description: 'Track campaign progress, revenue, and donor engagement in real time.',
    prompt: 'What campaigns are currently active?',
    color: 'text-violet-600 dark:text-violet-400',
  },
  {
    icon: Mail,
    title: 'Personalized Outreach',
    description: 'Draft thank-you notes, follow-ups, and re-engagement emails instantly.',
    prompt: 'Draft a thank-you email for our recent donors',
    color: 'text-emerald-600 dark:text-emerald-400',
  },
  {
    icon: Search,
    title: 'Smart Segments',
    description: 'Build contact segments by donation amount, frequency, or engagement.',
    prompt: 'Create a segment of lapsed donors from the last year',
    color: 'text-amber-600 dark:text-amber-400',
  },
];

const SUGGESTED_PROMPTS = [
  'Show me top donors this month',
  'Draft a thank-you email for recent donors',
  'What campaigns are currently active?',
  'Analyze our donor retention rate',
  "Find donors who haven't given in 6 months",
  "What's the average donation this quarter?",
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DonixFullPage() {
  const { chat } = useDonix();
  const {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    conversationId,
    sendMessage,
    clearConversation,
  } = chat;

  const { data: user } = useCurrentUser();
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0 && !streamingText && activeToolCalls.length === 0;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, streamingText, activeToolCalls]);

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

  return (
    <motion.div
      className="flex h-full"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* ── Left sidebar ─────────────────────────────────────────────────── */}
      <motion.aside
        variants={itemVariants}
        className="flex w-64 shrink-0 flex-col gap-3 border-r border-border/40 p-4"
      >
        {/* Brand + identity */}
        <div className="flex items-center gap-3 px-1 py-1">
          <Sparkles className={cn('h-5 w-5 shrink-0 text-violet-500', isStreaming && 'animate-orb-think')} />
          <div>
            <p className="text-[13px] font-semibold text-foreground">Donix</p>
            <p className="text-[11px] text-muted-foreground">AI co-pilot</p>
          </div>
        </div>

        {/* New conversation */}
        <button
          onClick={clearConversation}
          className={cn(
            'flex h-9 w-full items-center gap-2 rounded-lg px-3',
            'text-[13px] font-medium text-muted-foreground',
            'transition-colors hover:bg-accent hover:text-foreground'
          )}
        >
          <Plus className="h-4 w-4" />
          New conversation
        </button>

        {/* Capabilities */}
        <div className="space-y-1">
          <p className="px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/50">
            Capabilities
          </p>
          {CAPABILITIES.map((cap) => {
            const Icon = cap.icon;
            return (
              <button
                key={cap.title}
                onClick={() => sendMessage(cap.prompt)}
                disabled={isStreaming}
                className={cn(
                  'group flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left',
                  'transition-colors hover:bg-accent',
                  'disabled:pointer-events-none disabled:opacity-50'
                )}
              >
                <Icon className={cn('h-4 w-4 shrink-0', cap.color)} />
                <span className="text-[12px] font-medium text-foreground/70 group-hover:text-foreground">
                  {cap.title}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-border/50" />

        {/* Tips */}
        <div className="px-1 py-2">
          <div className="mb-1.5 flex items-center gap-1.5">
            <Zap className="h-3 w-3 text-muted-foreground/50" />
            <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/50">
              Quick tip
            </span>
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            Ask Donix to search donors, pull stats, or draft outreach. It has access to your live
            CRM data.
          </p>
        </div>

        {conversationId && (
          <button
            onClick={clearConversation}
            className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] text-muted-foreground/60 transition-colors hover:bg-accent hover:text-foreground"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear conversation
          </button>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Go to Dashboard link */}
        <Link
          href="/dashboard"
          className={cn(
            'flex items-center gap-2.5 rounded-lg px-3 py-2.5',
            'text-[13px] font-medium text-muted-foreground',
            'transition-colors hover:bg-accent hover:text-foreground'
          )}
        >
          <LayoutDashboard className="h-4 w-4" />
          Go to Dashboard
        </Link>
      </motion.aside>

      {/* ── Main chat area ───────────────────────────────────────────────── */}
      <motion.div variants={itemVariants} className="flex flex-1 flex-col overflow-hidden">
        {/* Header */}
        <div className="flex h-12 shrink-0 items-center justify-between border-b border-border/60 px-6">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-muted-foreground" />
            <span className="text-[13px] font-medium text-foreground">
              {conversationId ? 'Active conversation' : 'New conversation'}
            </span>
            {isStreaming && (
              <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <span className="inline-flex gap-0.5">
                  <span className="h-1 w-1 animate-bounce rounded-full bg-primary [animation-delay:0ms]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                  <span className="h-1 w-1 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
                </span>
                thinking
              </span>
            )}
          </div>
          <div className="flex items-center gap-3">
            {conversationId && (
              <div className="flex items-center gap-1">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                <span className="text-[10px] font-medium text-primary">Live</span>
              </div>
            )}
            <div className="flex items-center gap-1.5">
              <Heart className="h-3.5 w-3.5 text-emerald-500" />
              <span className="text-[12px] font-medium text-muted-foreground">DonorLens</span>
            </div>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-6 py-5 scrollbar-thin">
          {isEmpty ? (
            <div className="flex h-full flex-col items-center justify-center gap-8 py-8">
              <div className="flex flex-col items-center gap-3 text-center">
                <Sparkles className="h-8 w-8 text-violet-500" />
                <div>
                  <h2 className="text-[18px] font-semibold tracking-tight text-foreground">
                    {getGreeting()}, {firstName}
                  </h2>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    Ask me anything about your donors, campaigns, or get instant insights.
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
                      onClick={() => sendMessage(cap.prompt)}
                      className={cn(
                        'group flex items-start gap-3 rounded-lg p-4 text-left',
                        'transition-colors hover:bg-accent'
                      )}
                    >
                      <Icon className={cn('mt-0.5 h-5 w-5 shrink-0', cap.color)} />
                      <div>
                        <p className="text-[12px] font-semibold text-foreground">{cap.title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">
                          {cap.description}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Suggested prompts */}
              <div className="flex w-full max-w-2xl flex-wrap justify-center gap-2">
                {SUGGESTED_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    onClick={() => sendMessage(prompt)}
                    className={cn(
                      'rounded-full px-3 py-1.5 text-[11px] font-medium',
                      'text-muted-foreground transition-colors',
                      'hover:bg-accent hover:text-foreground'
                    )}
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="mx-auto flex max-w-2xl flex-col gap-4">
              {messages.map((msg) => (
                <DonixMessage key={msg.id} message={msg} />
              ))}

              {activeToolCalls.length > 0 && (
                <div className="flex flex-wrap gap-1.5 animate-msg-in">
                  {activeToolCalls.map((tc) => (
                    <DonixToolChip key={tc.id} toolCall={tc} />
                  ))}
                </div>
              )}

              {streamingText && (
                <div className="animate-msg-in max-w-[85%] rounded-2xl rounded-bl-sm bg-muted/60 px-4 py-3 text-[13px] leading-relaxed text-foreground">
                  {streamingText}
                  <span className="ml-0.5 inline-block h-4 w-0.5 animate-pulse bg-primary align-middle" />
                </div>
              )}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="shrink-0 border-t border-border/60 p-4">
          <div className="mx-auto max-w-2xl">
            <div
              className={cn(
                'flex items-end gap-3 rounded-xl bg-muted/40 px-4 py-3',
                'transition-colors focus-within:bg-muted/60'
              )}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                placeholder="Ask Donix anything about your donors or campaigns..."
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
                  'text-muted-foreground',
                  'transition-all duration-150',
                  'hover:text-foreground active:scale-95',
                  'disabled:cursor-not-allowed disabled:opacity-40'
                )}
              >
                <ArrowUp className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-center text-[11px] text-muted-foreground/40">
              Enter to send · Shift+Enter for newline · Donix has access to live CRM data
            </p>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
