'use client';

import { useRef, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import { Loader2 } from 'lucide-react';
import { ScrollArea } from '@dl/ui/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useStreams } from '@/hooks/useStreams';
import type { StreamMessage, StreamBlock } from '@/types/stream';
import { DonixStructuredBlock } from '@/components/donix/DonixStructuredBlock';
import { NarrativeBlock, FormBlock, ConfirmBlock, ActionsBlock } from './blocks';

const DONIX_BLOCK_TYPES = new Set([
  'data-table',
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

function StreamBlockRenderer({ block }: { block: StreamBlock }) {
  if (DONIX_BLOCK_TYPES.has(block.type)) {
    return <DonixStructuredBlock block={block as any} />;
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
}

function MessageBubble({ message }: { message: StreamMessage }) {
  const isUser = message.role === 'user';
  const hasBlocks = !isUser && message.blocks && message.blocks.length > 0;

  return (
    <div className={cn('flex flex-col gap-2', isUser ? 'items-end' : 'items-start')}>
      {!isUser && (
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          Assistant
        </span>
      )}
      {isUser && (
        <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
          You
        </span>
      )}

      {message.content && (
        <div
          className={cn(
            'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed',
            isUser
              ? 'rounded-br-sm bg-primary text-primary-foreground'
              : 'rounded-bl-sm bg-muted/60 text-foreground'
          )}
        >
          {isUser ? (
            <span className="whitespace-pre-wrap">{message.content}</span>
          ) : (
            <ReactMarkdown
              components={{
                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                ul: ({ children }) => <ul className="list-none space-y-1 pl-0">{children}</ul>,
                li: ({ children }) => (
                  <li className="flex items-start gap-1.5 text-[12px] leading-relaxed">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-foreground/40" />
                    <span>{children}</span>
                  </li>
                ),
                ol: ({ children }) => (
                  <ol className="list-inside list-decimal space-y-1">{children}</ol>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </div>
      )}

      {hasBlocks && (
        <div className="flex w-full max-w-[85%] flex-col gap-2">
          {message.blocks!.map((block, i) => (
            <StreamBlockRenderer key={i} block={block} />
          ))}
        </div>
      )}
    </div>
  );
}

function HomeView({ messages }: { messages: StreamMessage[] }) {
  const greeting = useMemo(() => getGreeting(), []);

  return (
    <div className="flex flex-col gap-6 py-8">
      <div className="px-1">
        <h1 className="text-lg font-semibold text-foreground">{greeting}</h1>
        <p className="mt-0.5 text-[13px] text-muted-foreground">What would you like to work on?</p>
      </div>
      {messages.length === 0 ? (
        <div className="space-y-2 px-1">
          {[
            "Show me a summary of this month's donations",
            'Draft a thank-you email to recent donors',
            'Create a new fundraising campaign',
          ].map((prompt) => (
            <SuggestedPrompt key={prompt} text={prompt} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {messages.map((msg) => (
            <MessageBubble key={msg.id} message={msg} />
          ))}
        </div>
      )}
    </div>
  );
}

function SuggestedPrompt({ text }: { text: string }) {
  const { sendMessage } = useStreams();
  return (
    <button
      onClick={() => sendMessage(text)}
      className="w-full rounded-md border border-border/60 px-3 py-2.5 text-left text-[13px] text-foreground/80 transition-colors hover:bg-muted/40"
    >
      {text}
    </button>
  );
}

function StreamingIndicator() {
  return (
    <div className="flex items-center gap-1.5 px-1 py-2">
      <Loader2 className="h-3 w-3 animate-spin text-muted-foreground" />
      <span className="text-[12px] text-muted-foreground">Thinking...</span>
    </div>
  );
}

export function StreamContent() {
  const { activeStream, isStreaming } = useStreams();
  const bottomRef = useRef<HTMLDivElement>(null);

  const messages = activeStream?.messages ?? [];

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isStreaming]);

  if (!activeStream) {
    return (
      <div className="flex h-full items-center justify-center">
        <p className="text-[13px] text-muted-foreground">Select or create a stream</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="mx-auto max-w-2xl px-4 pb-4">
        {activeStream.type === 'home' ? (
          <HomeView messages={messages} />
        ) : (
          <div className="flex flex-col gap-4 py-4">
            {messages.map((msg) => (
              <MessageBubble key={msg.id} message={msg} />
            ))}
          </div>
        )}
        {isStreaming && <StreamingIndicator />}
        <div ref={bottomRef} />
      </div>
    </ScrollArea>
  );
}
