'use client';

import { memo, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import {
  Search,
  Target,
  User,
  Calendar,
  ChevronDown,
  ChevronUp,
  ArrowUpRight,
  History,
  ChevronRight,
} from 'lucide-react';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import type { StreamMessage, StreamBlock } from '@/types/stream';
import { StreamStructuredBlock } from '@/components/streams/StreamStructuredBlock';
import { StreamAgentTimeline } from '@/components/streams/StreamAgentTimeline';
import { AgentDots } from '@/components/ui/agent-loader';
import { ErrorBoundary } from '@/components/ui/error-boundary';
import { NarrativeBlock, FormBlock, ConfirmBlock, ActionsBlock } from './blocks';

const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;

const STREAM_BLOCK_TYPES = new Set([
  'metric-card',
  'metric-grid',
  'action-card',
  'email-draft',
  'entity-card',
  'chart-summary',
]);

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// ─── Structured Block Components ──────────────────────────────────────────────

const StreamEntityPicker = memo(function StreamEntityPicker({
  data,
}: {
  data: Record<string, any>;
}) {
  const { sendMessage } = useStreams();
  const [search, setSearch] = useState('');
  const title = data.title as string | undefined;
  const entityType = data.entityType as string | undefined;
  const items = (data.items ?? []) as Array<{
    id: string;
    name: string;
    subtitle?: string;
    status?: string;
    stats?: Array<{ label: string; value: string }>;
    action?: string;
  }>;

  const filtered = search
    ? items.filter((item) => item.name.toLowerCase().includes(search.toLowerCase()))
    : items;

  const ENTITY_ICONS: Record<string, typeof Target> = {
    campaign: Target,
    contact: User,
    donor: User,
    event: Calendar,
  };
  const Icon = ENTITY_ICONS[entityType ?? ''] ?? Target;

  const STATUS_COLORS: Record<string, string> = {
    active: 'bg-emerald-500',
    completed: 'bg-blue-500',
    draft: 'bg-amber-500',
    published: 'bg-emerald-500',
    paused: 'bg-gray-400',
    cancelled: 'bg-red-500',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      <div className="border-b border-border/40 px-3 py-2.5">
        <div className="flex items-center justify-between">
          {title && (
            <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              {title}
            </p>
          )}
          <span className="text-[10px] text-muted-foreground">{items.length} items</span>
        </div>
        {items.length > 3 && (
          <div className="mt-2 flex items-center gap-2 rounded-md border border-border/40 bg-muted/20 px-2.5 py-1.5">
            <Search className="h-3 w-3 text-muted-foreground/50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={`Search ${entityType ?? 'items'}...`}
              aria-label={`Search ${entityType ?? 'items'}`}
              className="w-full bg-transparent text-[12px] outline-none placeholder:text-muted-foreground/40"
            />
          </div>
        )}
      </div>
      <div className="max-h-[320px] overflow-y-auto scrollbar-thin">
        {filtered.length === 0 ? (
          <div className="px-3 py-6 text-center text-[12px] text-muted-foreground/60">
            No matching {entityType ?? 'items'} found
          </div>
        ) : (
          filtered.map((item) => (
            <button
              key={item.id}
              onClick={() => sendMessage(item.action ?? `Analyze ${item.name}`)}
              className="flex w-full items-center gap-3 border-b border-border/20 px-3 py-2.5 text-left transition-colors last:border-0 hover:bg-primary/5"
            >
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/8 ring-1 ring-primary/10">
                <Icon className="h-3.5 w-3.5 text-primary" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate text-[13px] font-medium text-foreground">{item.name}</p>
                  {item.status && (
                    <span className="flex items-center gap-1 rounded-full bg-muted/50 px-1.5 py-0.5">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 rounded-full',
                          STATUS_COLORS[item.status] ?? 'bg-gray-400'
                        )}
                      />
                      <span className="text-[9px] font-medium text-muted-foreground">
                        {item.status}
                      </span>
                    </span>
                  )}
                </div>
                {item.subtitle && (
                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                    {item.subtitle}
                  </p>
                )}
              </div>
              {item.stats && (
                <div className="hidden shrink-0 gap-3 sm:flex">
                  {item.stats.map((s) => (
                    <div key={s.label} className="text-right">
                      <p className="text-[12px] font-semibold tabular-nums text-foreground">
                        {s.value}
                      </p>
                      <p className="text-[9px] text-muted-foreground">{s.label}</p>
                    </div>
                  ))}
                </div>
              )}
            </button>
          ))
        )}
      </div>
    </motion.div>
  );
});

const StreamDataTable = memo(function StreamDataTable({ data }: { data: Record<string, any> }) {
  const { sendMessage } = useStreams();
  const [expanded, setExpanded] = useState(false);
  const columns = (data.columns ?? []) as string[];
  const rows = (data.rows ?? []) as Record<string, any>[];
  const title = data.title as string | undefined;
  const entityType = data.entityType as string | undefined;
  const maxPreview = (data.maxPreview as number) ?? 10;
  const displayRows = expanded ? rows : rows.slice(0, maxPreview);
  const hasMore = rows.length > maxPreview;

  const ROW_ACTIONS: Record<string, (row: Record<string, any>) => string> = {
    donor: (row) => `Show me details for ${row.Name}`,
    campaign: (row) => `Analyze ${row.Name} campaign`,
    event: (row) => `Analyze ${row.Name} event`,
  };

  const handleRowClick = (row: Record<string, any>) => {
    const actionFn = ROW_ACTIONS[entityType ?? ''];
    if (actionFn) sendMessage(actionFn(row));
  };

  const isClickable = !!entityType && !!ROW_ACTIONS[entityType];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full overflow-hidden rounded-lg border border-border/60 bg-background"
    >
      {title && (
        <div className="border-b border-border/40 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
            {title}
          </p>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full text-[12px]">
          <thead>
            <tr className="border-b border-border/40 bg-muted/30">
              {columns.map((col) => (
                <th
                  key={col}
                  scope="col"
                  className="px-3 py-2 text-left font-medium text-muted-foreground"
                >
                  {col}
                </th>
              ))}
              {isClickable && (
                <th scope="col" className="w-8 px-2 py-2">
                  <span className="sr-only">Action</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row, i) => (
              <tr
                key={row._id ?? i}
                onClick={() => isClickable && handleRowClick(row)}
                className={cn(
                  'border-b border-border/20 last:border-0 transition-colors',
                  isClickable
                    ? 'cursor-pointer hover:bg-primary/5 active:bg-primary/10'
                    : 'hover:bg-muted/20'
                )}
              >
                {columns.map((col, colIdx) => (
                  <td
                    key={col}
                    className={cn(
                      'px-3 py-2 tabular-nums',
                      colIdx === 0 && isClickable ? 'font-medium text-primary' : 'text-foreground'
                    )}
                  >
                    {col === 'Total Given' || col === 'Goal' || col === 'Raised'
                      ? `$${Number(row[col] ?? 0).toLocaleString()}`
                      : String(row[col] ?? '—')}
                  </td>
                ))}
                {isClickable && (
                  <td className="px-2 py-2">
                    <ArrowUpRight className="h-3 w-3 text-muted-foreground/30" />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {hasMore && (
        <button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={expanded}
          className="flex w-full items-center justify-center gap-1 border-t border-border/40 px-3 py-1.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/5"
        >
          {expanded ? (
            <>
              Show less <ChevronUp className="h-3 w-3" />
            </>
          ) : (
            <>
              Show {rows.length - maxPreview} more <ChevronDown className="h-3 w-3" />
            </>
          )}
        </button>
      )}
    </motion.div>
  );
});

const StreamBlockRenderer = memo(function StreamBlockRenderer({ block }: { block: StreamBlock }) {
  if (block.type === 'data-table') {
    return <StreamDataTable data={block.data} />;
  }

  if (STREAM_BLOCK_TYPES.has(block.type)) {
    return <StreamStructuredBlock block={block as any} />;
  }

  if (block.type === 'entity-picker') {
    return <StreamEntityPicker data={block.data} />;
  }

  switch (block.type) {
    case 'narrative':
      return <NarrativeBlock content={block.data.content} section={block.data.section} />;
    case 'form':
      return (
        <FormBlock
          entityType={block.data.entityType}
          fields={block.data.fields}
          values={block.data.values ?? {}}
          onSubmit={block.data.onSubmit ?? (() => {})}
          onCancel={block.data.onCancel ?? (() => {})}
          submitLabel={block.data.submitLabel}
          description={block.data.description}
        />
      );
    case 'confirm':
      return (
        <ConfirmBlock
          title={block.data.title}
          description={block.data.description}
          confirmLabel={block.data.confirmLabel}
          cancelLabel={block.data.cancelLabel}
          variant={block.data.variant}
          onConfirm={block.data.onConfirm ?? (() => {})}
          onCancel={block.data.onCancel ?? (() => {})}
        />
      );
    case 'actions':
      return <ActionsBlock title={block.data.title} actions={block.data.actions ?? []} />;
    default:
      return null;
  }
});

// ─── Response View (replaces chat bubbles) ────────────────────────────────────

function ResponseView({ message, isStreaming }: { message: StreamMessage; isStreaming?: boolean }) {
  const hasBlocks = message.blocks && message.blocks.length > 0;
  const hasToolCalls = message.toolCalls && message.toolCalls.length > 0;

  return (
    <motion.div
      key={message.id}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -4 }}
      transition={{ duration: 0.25, ease: EASE_OUT_EXPO }}
      className="flex flex-col gap-3"
    >
      {/* Agent timeline — compact */}
      {hasToolCalls && (
        <StreamAgentTimeline toolCalls={message.toolCalls! as any} isStreaming={!!isStreaming} />
      )}

      {/* Text response — no bubble, just clean text */}
      {message.content && (
        <div className="text-[13px] leading-relaxed text-foreground/90">
          <ReactMarkdown
            components={{
              h2: ({ children }) => (
                <h2 className="text-[15px] font-semibold text-foreground mt-3 mb-1.5">
                  {children}
                </h2>
              ),
              h3: ({ children }) => (
                <h3 className="text-[14px] font-semibold text-foreground mt-2 mb-1">{children}</h3>
              ),
              p: ({ children }) => <p className="mb-1.5">{children}</p>,
              strong: ({ children }) => (
                <strong className="font-semibold text-foreground">{children}</strong>
              ),
              em: ({ children }) => <em className="italic">{children}</em>,
              code: ({ children }) => (
                <code className="rounded bg-muted px-1 py-0.5 text-[11px] font-mono">
                  {children}
                </code>
              ),
              ul: ({ children }) => <ul className="list-none pl-0 space-y-0.5 my-1">{children}</ul>,
              li: ({ children }) => (
                <li className="flex items-start gap-1.5 text-[12.5px] leading-relaxed">
                  <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-foreground/40" />
                  <span>{children}</span>
                </li>
              ),
              ol: ({ children }) => (
                <ol className="list-decimal list-inside space-y-0.5 my-1">{children}</ol>
              ),
            }}
          >
            {message.content}
          </ReactMarkdown>
        </div>
      )}

      {/* Structured blocks */}
      {hasBlocks && (
        <div className="flex flex-col gap-2.5">
          {message.blocks!.map((block, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25, delay: i * 0.06, ease: EASE_OUT_EXPO }}
            >
              <ErrorBoundary compact>
                <StreamBlockRenderer block={block} />
              </ErrorBoundary>
            </motion.div>
          ))}
        </div>
      )}
    </motion.div>
  );
}

// ─── History Breadcrumb ───────────────────────────────────────────────────────

function HistoryBreadcrumb({ messages }: { messages: StreamMessage[] }) {
  const { sendMessage } = useStreams();
  const [showHistory, setShowHistory] = useState(false);

  // Get user messages as history trail (skip the latest pair)
  const userMessages = messages.filter((m) => m.role === 'user');
  const historyItems = userMessages.slice(0, -1); // all but the current query

  if (historyItems.length === 0) return null;

  return (
    <div className="mb-3">
      <button
        onClick={() => setShowHistory(!showHistory)}
        aria-expanded={showHistory}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-md px-2 py-1',
          'text-[11px] font-medium text-muted-foreground/70',
          'transition-colors hover:bg-muted/40 hover:text-muted-foreground'
        )}
      >
        <History className="h-3 w-3" />
        {historyItems.length} previous {historyItems.length === 1 ? 'query' : 'queries'}
        <ChevronRight className={cn('h-3 w-3 transition-transform', showHistory && 'rotate-90')} />
      </button>

      <AnimatePresence>
        {showHistory && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.15 }}
            className="mt-1.5 overflow-hidden"
          >
            <div className="flex flex-wrap gap-1.5 pl-1">
              {historyItems.map((msg) => (
                <button
                  key={msg.id}
                  onClick={() => sendMessage(msg.content)}
                  className={cn(
                    'rounded-md border border-border/40 bg-muted/20 px-2 py-1',
                    'text-[11px] text-muted-foreground',
                    'transition-colors hover:bg-muted/50 hover:text-foreground',
                    'max-w-[200px] truncate'
                  )}
                >
                  {msg.content}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ─── Home View ────────────────────────────────────────────────────────────────

function HomeView() {
  const greeting = useMemo(() => getGreeting(), []);
  const { sendMessage } = useStreams();

  const quickActions = [
    "Show me this month's donation overview",
    'Show me all donors',
    'View active campaigns',
    'Show upcoming events',
  ];

  return (
    <div className="flex flex-col items-center justify-center py-12">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, ease: EASE_OUT_EXPO }}
        className="text-center"
      >
        <h1 className="text-lg font-semibold text-foreground">{greeting}</h1>
        <p className="mt-1 text-[13px] text-muted-foreground">
          Pick a module below or try a quick action
        </p>
      </motion.div>

      <div className="mt-6 grid w-full max-w-md grid-cols-2 gap-2">
        {quickActions.map((prompt, i) => (
          <motion.button
            key={prompt}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: 0.1 + i * 0.05, ease: EASE_OUT_EXPO }}
            onClick={() => sendMessage(prompt)}
            className={cn(
              'rounded-lg border border-border/60 px-3 py-3 text-left',
              'text-[12px] leading-snug text-foreground/80',
              'transition-colors hover:bg-muted/40 hover:border-border'
            )}
          >
            {prompt}
          </motion.button>
        ))}
      </div>
    </div>
  );
}

// ─── Streaming Indicator ──────────────────────────────────────────────────────

function StreamingIndicator() {
  return (
    <motion.div
      role="status"
      aria-live="polite"
      aria-label="AI is processing"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="flex items-center gap-2 py-3"
    >
      <AgentDots size="sm" />
      <span className="text-[12px] text-muted-foreground">Working on it...</span>
    </motion.div>
  );
}

// ─── Main Export ──────────────────────────────────────────────────────────────

export function StreamContent() {
  const { activeStream, isStreaming } = useStreams();

  const messages = activeStream?.messages ?? [];

  // Find the latest user message and its corresponding assistant response
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const lastAssistantMsg = [...messages].reverse().find((m) => m.role === 'assistant');

  // Show the current query as a label
  const currentQuery = lastUserMsg?.content;

  if (!activeStream) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[13px] text-muted-foreground">Select or create a stream</p>
      </div>
    );
  }

  // No messages yet — show home
  if (messages.length === 0) {
    return (
      <ScrollArea className="h-full">
        <div className="mx-auto max-w-2xl px-4">
          <HomeView />
        </div>
      </ScrollArea>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-2xl px-4 py-4">
        {/* History breadcrumb — collapsible */}
        <HistoryBreadcrumb messages={messages} />

        {/* Current query label */}
        {currentQuery && (
          <motion.div
            key={currentQuery}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="mb-3 flex items-center gap-2"
          >
            <div className="h-px flex-1 bg-border/40" />
            <span className="shrink-0 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-medium text-primary">
              {currentQuery.length > 60 ? currentQuery.slice(0, 57) + '...' : currentQuery}
            </span>
            <div className="h-px flex-1 bg-border/40" />
          </motion.div>
        )}

        {/* Latest response — the main content area */}
        <AnimatePresence mode="wait">
          {isStreaming && !lastAssistantMsg?.content && !lastAssistantMsg?.blocks?.length ? (
            <StreamingIndicator key="streaming" />
          ) : lastAssistantMsg ? (
            <ResponseView
              key={lastAssistantMsg.id}
              message={lastAssistantMsg}
              isStreaming={isStreaming}
            />
          ) : null}
        </AnimatePresence>

        {/* Streaming indicator below content when content is partially loaded */}
        {isStreaming && (lastAssistantMsg?.content || lastAssistantMsg?.blocks?.length) && (
          <StreamingIndicator />
        )}
      </div>
    </ScrollArea>
  );
}
