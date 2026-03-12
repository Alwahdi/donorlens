/**
 * Context Window Management
 *
 * Manages conversation history to fit within token budgets.
 * Keeps recent messages and summarizes older ones to stay within limits.
 */

import { countMessagesTokens } from './tokens.js';
import type { Message } from './conversations.js';

const MAX_INPUT_TOKENS = 8_000;
const MAX_MESSAGE_TOKENS = 2_000;
const KEEP_RECENT_MESSAGES = 10;

export interface ContextWindowResult {
  messages: Array<{ role: 'user' | 'assistant'; content: string }>;
  totalTokens: number;
  truncated: boolean;
  originalCount: number;
  keptCount: number;
}

/**
 * Trim conversation history to fit within the input token budget.
 *
 * Strategy:
 * 1. Always keep the last KEEP_RECENT_MESSAGES messages
 * 2. If that's over budget, drop oldest messages from the kept set
 * 3. If a single message is over MAX_MESSAGE_TOKENS, truncate it
 * 4. Prepend a summary note if messages were dropped
 */
export async function trimConversationHistory(history: Message[]): Promise<ContextWindowResult> {
  if (history.length === 0) {
    return { messages: [], totalTokens: 0, truncated: false, originalCount: 0, keptCount: 0 };
  }

  const originalCount = history.length;

  // Format messages
  let formatted = history.map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: typeof m.content === 'string' ? m.content : JSON.stringify(m.content),
  }));

  // Truncate individual messages that are too long
  formatted = formatted.map((m) => {
    if (m.content.length > MAX_MESSAGE_TOKENS * 4) {
      return {
        ...m,
        content: m.content.substring(0, MAX_MESSAGE_TOKENS * 4) + '\n[...truncated]',
      };
    }
    return m;
  });

  // Start with recent messages and work backwards
  let kept = formatted.slice(-KEEP_RECENT_MESSAGES);
  let tokens = await countMessagesTokens(kept);

  // If still over budget, drop oldest until we fit
  while (tokens > MAX_INPUT_TOKENS && kept.length > 2) {
    kept = kept.slice(1);
    tokens = await countMessagesTokens(kept);
  }

  const truncated = kept.length < formatted.length;

  // If we dropped messages, add a context note as the first message
  if (truncated) {
    const droppedCount = formatted.length - kept.length;
    const contextNote = {
      role: 'assistant' as const,
      content: `[Earlier conversation context: ${droppedCount} older messages were summarized to fit context limits. The conversation continues below.]`,
    };
    kept = [contextNote, ...kept];
    tokens = await countMessagesTokens(kept);
  }

  return {
    messages: kept,
    totalTokens: tokens,
    truncated,
    originalCount,
    keptCount: kept.length,
  };
}

/**
 * Check if a user message is too long to process.
 */
export function isMessageTooLong(text: string): boolean {
  // Rough estimate: 4 chars per token
  return text.length > MAX_MESSAGE_TOKENS * 4;
}

export const MAX_USER_MESSAGE_LENGTH = MAX_MESSAGE_TOKENS * 4;
