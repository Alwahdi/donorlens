'use client';

import { useState, useEffect, useRef, useCallback, type KeyboardEvent } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  Plus,
  Trash2,
  MessageSquare,
  MoreHorizontal,
  Pencil,
  Users,
  BarChart3,
  Mail,
  Search,
  TrendingUp,
  ArrowUp,
  Brain,
  Target,
  Filter,
} from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@dl/ui/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import { AnimatePresence } from 'framer-motion';
import { StreamMessage } from '@/components/streams/StreamMessage';
import { ThinkingIndicator } from '@/components/streams/ThinkingIndicator';
import { ModuleSelector } from '@/components/streams/ModuleSelector';
import type { Module, ModuleAction } from '@/components/streams/ModuleActionMenu';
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

export default function StreamDashboardPage() {
  const {
    activeStream,
    activeStreamId,
    createStream,
    switchStream,
    sendMessage,
    isStreaming,
    deleteStream,
    renameStream,
    streams,
  } = useStreams();

  const { data: user } = useCurrentUser();
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const messages = activeStream?.messages ?? [];
  const conversationId = activeStream?.id ?? null;

  // Auto-create a home stream if none exists
  useEffect(() => {
    if (streams.length === 0) return;
    if (!activeStream) {
      const home = streams.find((s) => s.type === 'home');
      if (!home) createStream('Home');
    }
  }, [streams, activeStream, createStream]);

  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const renameInputRef = useRef<HTMLInputElement>(null);

  const handleStartRename = useCallback((streamId: string, currentName: string) => {
    setRenamingId(streamId);
    setRenameValue(currentName);
  }, []);

  const handleSubmitRename = useCallback(() => {
    if (renamingId && renameValue.trim()) {
      renameStream(renamingId, renameValue.trim());
    }
    setRenamingId(null);
    setRenameValue('');
  }, [renamingId, renameValue, renameStream]);

  const handleRenameKeyDown = useCallback(
    (e: KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmitRename();
      } else if (e.key === 'Escape') {
        setRenamingId(null);
        setRenameValue('');
      }
    },
    [handleSubmitRename]
  );

  useEffect(() => {
    if (renamingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [renamingId]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const isEmpty = messages.length === 0;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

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

  const clearConversation = useCallback(() => {
    createStream('New conversation');
  }, [createStream]);

  const handleActionSelect = useCallback(
    (mod: Module, action: ModuleAction) => {
      if (isStreaming) return;
      sendMessage(action.prompt, { module: mod.id, action: action.id } as any);
    },
    [isStreaming, sendMessage]
  );

  return (
    <motion.div
      className="-mx-5 -my-5 lg:-mx-7 flex h-[calc(100vh-8rem)] overflow-hidden"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Left sidebar — chat history */}
      <motion.aside
        variants={itemVariants}
        className="hidden w-60 shrink-0 flex-col border-r border-border/40 lg:flex h-full overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center border-b border-border/40 px-4 py-3">
          <p className="text-[13px] font-semibold text-foreground">Donix</p>
        </div>

        {/* New conversation */}
        <div className="px-3 py-2">
          <button
            onClick={clearConversation}
            className={cn(
              'flex h-9 w-full items-center gap-2 rounded-lg px-3',
              'text-[13px] font-medium text-muted-foreground',
              'border border-dashed border-border/60',
              'transition-colors hover:bg-accent hover:text-foreground hover:border-border'
            )}
          >
            <Plus className="h-4 w-4" />
            New conversation
          </button>
        </div>

        {/* Chat history list */}
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3 scrollbar-thin">
          <p className="mb-1.5 px-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground/50">
            History
          </p>
          <div className="space-y-0.5">
            {streams
              .filter((s) => s.messages.length > 0)
              .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
              .map((stream) => {
                const isActive = stream.id === activeStreamId;
                const isRenaming = renamingId === stream.id;
                const firstUserMsg = stream.messages.find((m) => m.role === 'user');
                const preview = firstUserMsg?.content ?? stream.name;
                const msgCount = stream.messages.filter((m) => m.role === 'user').length;

                return (
                  <div key={stream.id} className="group relative">
                    {isRenaming ? (
                      <div className="flex items-center gap-2 rounded-lg bg-primary/10 px-2.5 py-2">
                        <MessageSquare className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <input
                          ref={renameInputRef}
                          value={renameValue}
                          onChange={(e) => setRenameValue(e.target.value)}
                          onKeyDown={handleRenameKeyDown}
                          onBlur={handleSubmitRename}
                          className="min-w-0 flex-1 rounded bg-background/80 px-1.5 py-0.5 text-[12px] font-medium leading-snug text-foreground outline-none ring-1 ring-primary/40 focus:ring-primary"
                        />
                      </div>
                    ) : (
                      <button
                        onClick={() => switchStream(stream.id)}
                        className={cn(
                          'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left',
                          'transition-colors duration-100',
                          isActive
                            ? 'bg-primary/10 text-foreground'
                            : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                        )}
                      >
                        <MessageSquare
                          className={cn(
                            'mt-0.5 h-3.5 w-3.5 shrink-0',
                            isActive ? 'text-primary' : 'text-muted-foreground/50'
                          )}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[12px] font-medium leading-snug">
                            {preview.length > 40 ? preview.slice(0, 37) + '...' : preview}
                          </p>
                          <p className="mt-0.5 text-[10px] text-muted-foreground/60">
                            {msgCount} message{msgCount !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </button>
                    )}
                    {/* Three-dot menu */}
                    {!isRenaming && (
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button
                            onClick={(e) => e.stopPropagation()}
                            className={cn(
                              'absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded',
                              'text-muted-foreground/40 transition-all',
                              'hover:bg-accent hover:text-foreground',
                              'opacity-0 group-hover:opacity-100',
                              'focus:opacity-100 data-[state=open]:opacity-100'
                            )}
                          >
                            <MoreHorizontal className="h-3.5 w-3.5" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                          <DropdownMenuItem
                            className="text-[12px] cursor-pointer"
                            onClick={() => handleStartRename(stream.id, stream.name)}
                          >
                            <Pencil className="mr-2 h-3 w-3" />
                            Rename
                          </DropdownMenuItem>
                          {stream.type !== 'home' && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem
                                className="text-[12px] cursor-pointer text-destructive focus:text-destructive"
                                onClick={() => deleteStream(stream.id)}
                              >
                                <Trash2 className="mr-2 h-3 w-3" />
                                Delete
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    )}
                  </div>
                );
              })}
            {streams.filter((s) => s.messages.length > 0).length === 0 && (
              <p className="px-1 py-4 text-center text-[11px] text-muted-foreground/40">
                No conversations yet
              </p>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Main chat area */}
      <motion.div
        variants={itemVariants}
        className="flex flex-1 flex-col min-w-0 h-full overflow-hidden"
      >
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
                      onClick={() => sendMessage(cap.prompt)}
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
                      onClick={() => sendMessage(prompt.text)}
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
              {messages.map((msg) => (
                <div key={msg.id}>
                  <StreamMessage message={msg as any} />
                </div>
              ))}

              {/* Thinking indicator */}
              <AnimatePresence>
                {isStreaming &&
                  (() => {
                    const lastMsg = messages[messages.length - 1];
                    const showThinking =
                      lastMsg?.role === 'assistant' &&
                      !lastMsg.content &&
                      !(lastMsg as any).toolCalls?.length;
                    return showThinking ? <ThinkingIndicator key="thinking" /> : null;
                  })()}
              </AnimatePresence>

              {/* Suggestions from last assistant message */}
              {(() => {
                const lastAssistant = [...messages].reverse().find((m) => m.role === 'assistant');
                const suggestions = lastAssistant?.suggestions ?? [];
                return suggestions.length > 0 && !isStreaming ? (
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions.map((s, i) => (
                      <button
                        key={i}
                        onClick={() => sendMessage(s)}
                        className="rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-[11px] font-medium text-primary transition-all hover:border-primary/40 hover:bg-primary/10"
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                ) : null;
              })()}

              <div ref={bottomRef} />
            </div>
          )}
        </div>

        {/* Input area */}
        <div className="shrink-0 border-t border-border/60 p-4">
          <div className="mx-auto max-w-2xl">
            <div className="mb-2">
              <ModuleSelector onActionSelect={handleActionSelect} />
            </div>
            <div
              className={cn(
                'flex items-end gap-3 rounded-xl border border-border/60 bg-background px-4 py-3',
                'transition-all duration-150 focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10'
              )}
            >
              <textarea
                ref={textareaRef}
                rows={1}
                placeholder="Ask Donix anything about your donors or campaigns..."
                disabled={isStreaming}
                onKeyDown={handleKeyDown}
                className={cn(
                  'flex-1 resize-none border-0 bg-transparent text-[14px] leading-relaxed outline-none shadow-none',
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
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
