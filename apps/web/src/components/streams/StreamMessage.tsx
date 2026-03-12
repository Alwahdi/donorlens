'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { Cpu } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { ChatMessage, ModelInfo } from '@/hooks/useStreamChat';
import { StreamAgentTimeline } from './StreamAgentTimeline';
import { StreamStructuredBlock } from './StreamStructuredBlock';
import { StreamFeedback } from './StreamFeedback';
import { AgentProgress } from './AgentProgress';

function formatModelName(name: string): string {
  const map: Record<string, string> = {
    'claude-sonnet-4-20250514': 'Claude Sonnet 4',
    'claude-3-5-sonnet-20241022': 'Claude 3.5 Sonnet',
    'claude-3-5-haiku-20241022': 'Claude 3.5 Haiku',
    'claude-opus-4-20250514': 'Claude Opus 4',
    'claude-3-opus-20240229': 'Claude 3 Opus',
    'gpt-4o': 'GPT-4o',
    'gpt-4o-mini': 'GPT-4o Mini',
  };
  return map[name] ?? name.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function formatTokens(n: number): string {
  return n >= 1000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString();
}

function ModelInfoTooltip({ model }: { model: ModelInfo }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative inline-flex">
      <button
        onMouseEnter={() => setVisible(true)}
        onMouseLeave={() => setVisible(false)}
        onFocus={() => setVisible(true)}
        onBlur={() => setVisible(false)}
        aria-label="Model information"
        className="flex items-center justify-center opacity-30 hover:opacity-70 transition-opacity"
      >
        <Cpu className="h-3.5 w-3.5 text-muted-foreground" />
      </button>
      {visible && (
        <div className="absolute bottom-full right-0 mb-1.5 z-50 whitespace-nowrap rounded-lg border border-border/60 bg-popover px-3 py-2 text-[11px] shadow-lg">
          <div className="flex flex-col gap-0.5">
            <span className="font-medium text-foreground">{formatModelName(model.name)}</span>
            <span className="text-muted-foreground">
              {formatTokens(model.inputTokens)} in &middot; {formatTokens(model.outputTokens)} out
            </span>
            {model.costUsd > 0 && (
              <span className="text-muted-foreground">${model.costUsd.toFixed(4)}</span>
            )}
          </div>
          <div className="absolute -bottom-1 right-3 h-2 w-2 rotate-45 border-b border-r border-border/60 bg-popover" />
        </div>
      )}
    </div>
  );
}

interface StreamMessageProps {
  message: ChatMessage;
  conversationId?: string | null;
}

export function StreamMessage({ message, conversationId }: StreamMessageProps) {
  const isUser = message.role === 'user';
  const hasBlocks = !isUser && message.blocks && message.blocks.length > 0;
  const hasToolCalls = !isUser && message.toolCalls && message.toolCalls.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className={cn('flex flex-col gap-2', isUser ? 'items-end' : 'items-start')}
    >
      {/* Agent timeline (replaces flat tool chips) */}
      {hasToolCalls && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: 0.05 }}
          className="w-full"
        >
          <StreamAgentTimeline toolCalls={message.toolCalls!} isStreaming={false} />
        </motion.div>
      )}

      {/* Text bubble */}
      {message.content && (
        <motion.div
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.3, delay: hasToolCalls ? 0.1 : 0, ease: [0.16, 1, 0.3, 1] }}
          className={cn(
            'max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed',
            isUser
              ? 'rounded-br-sm bg-primary text-primary-foreground shadow-sm shadow-primary/20'
              : 'rounded-bl-sm bg-muted/60 text-foreground'
          )}
        >
          {isUser ? (
            <span className="whitespace-pre-wrap">{message.content}</span>
          ) : (
            <ReactMarkdown
              components={{
                h2: ({ children }) => (
                  <h2 className="text-[14px] font-semibold text-foreground mt-2 mb-1">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="text-[13px] font-semibold text-foreground mt-2 mb-1">
                    {children}
                  </h3>
                ),
                strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                em: ({ children }) => <em className="italic">{children}</em>,
                code: ({ className, children }) => (
                  <code className="rounded bg-muted px-1 py-0.5 text-[11px] font-mono">
                    {children}
                  </code>
                ),
                ul: ({ children }) => <ul className="list-none pl-0 space-y-1">{children}</ul>,
                li: ({ children }) => (
                  <li className="flex items-start gap-1.5 text-[12px] leading-relaxed">
                    <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-foreground/40" />
                    <span>{children}</span>
                  </li>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal list-inside space-y-1">{children}</ol>
                ),
              }}
            >
              {message.content}
            </ReactMarkdown>
          )}
        </motion.div>
      )}

      {/* Structured blocks */}
      {hasBlocks && (
        <div className="flex w-full flex-col gap-2">
          {message.blocks!.map((block, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: 0.1 + i * 0.08, ease: [0.16, 1, 0.3, 1] }}
            >
              <StreamStructuredBlock block={block} />
            </motion.div>
          ))}
        </div>
      )}

      {/* Agent progress indicator */}
      {!isUser && message.agentStatus && <AgentProgress status={message.agentStatus} />}

      {/* Model info + Feedback row */}
      {!isUser && (message.model || (message.messageId && conversationId)) && (
        <div className="flex items-center gap-2">
          {message.messageId && conversationId && (
            <StreamFeedback messageId={message.messageId} conversationId={conversationId} />
          )}
          {message.model && <ModelInfoTooltip model={message.model} />}
        </div>
      )}
    </motion.div>
  );
}
