'use client';

import { cn } from '@/lib/utils';
import type { ChatMessage } from '@/hooks/useDonixChat';
import { DonixToolChip } from './DonixToolChip';

interface DonixMessageProps {
  message: ChatMessage;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderMarkdown(text: string): string {
  return (
    escapeHtml(text)
      // Bold: **text**
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      // Inline code: `code`
      .replace(
        /`([^`]+)`/g,
        '<code class="rounded bg-muted px-1 py-0.5 text-[11px] font-mono">$1</code>'
      )
      // Line breaks
      .replace(/\n/g, '<br />')
  );
}

export function DonixMessage({ message }: DonixMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div
      className={cn('animate-msg-in flex flex-col gap-1.5', isUser ? 'items-end' : 'items-start')}
    >
      {/* Tool chips (assistant messages only) */}
      {!isUser && message.toolCalls && message.toolCalls.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {message.toolCalls.map((tc) => (
            <DonixToolChip key={tc.id} toolCall={tc} />
          ))}
        </div>
      )}

      {/* Bubble */}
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
            <span dangerouslySetInnerHTML={{ __html: renderMarkdown(message.content) }} />
          )}
        </div>
      )}
    </div>
  );
}
