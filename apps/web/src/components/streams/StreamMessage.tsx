'use client';

import { motion } from 'framer-motion';
import ReactMarkdown from 'react-markdown';
import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/hooks/useStreamChat';
import { StreamAgentTimeline } from './StreamAgentTimeline';
import { StreamStructuredBlock } from './StreamStructuredBlock';
import { StreamFeedback } from './StreamFeedback';
import { AgentProgress } from './AgentProgress';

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

      {/* Feedback (assistant messages only, when messageId is available) */}
      {!isUser && message.messageId && conversationId && (
        <StreamFeedback messageId={message.messageId} conversationId={conversationId} />
      )}
    </motion.div>
  );
}
