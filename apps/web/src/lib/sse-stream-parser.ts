/**
 * Shared SSE stream parser for AI chat responses.
 * Used by both useStreamChat (panel) and StreamsProvider (multi-stream).
 */

export interface SSEEvent {
  event: string;
  data: Record<string, unknown>;
}

export interface SSEToolCall {
  id: string;
  name: string;
  label: string;
  status: 'running' | 'done';
  result?: unknown;
}

export interface SSEStructuredBlock {
  type: string;
  data: Record<string, unknown>;
}

export interface SSEPendingAction {
  actionId: string;
  action: string;
  summary: string;
  toolName: string;
  toolInput: Record<string, unknown>;
}

export interface SSEAgentStatus {
  status: 'executing' | 'paused' | 'completed';
  step: number;
  maxSteps: number;
  reasoning: string;
}

export interface SSEModelInfo {
  tier: string;
  name: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface SSECallbacks {
  onChatStart?: (conversationId: string) => void;
  onTextDelta?: (fullText: string, displayText: string) => void;
  onToolStart?: (tool: SSEToolCall) => void;
  onToolEnd?: (toolId: string, result: unknown) => void;
  onStructuredBlock?: (block: SSEStructuredBlock) => void;
  onConfirmationRequired?: (action: SSEPendingAction) => void;
  onAgentStatus?: (status: SSEAgentStatus) => void;
  onSuggestions?: (options: string[]) => void;
  onQuotaWarning?: (data: { message: string; userPercent: number; orgPercent: number }) => void;
  onChatDone?: (
    finalText: string,
    blocks: SSEStructuredBlock[],
    suggestions: string[],
    messageId?: string,
    agentRunId?: string,
    model?: SSEModelInfo
  ) => void;
  onError?: (message: string) => void;
}

const SUGGESTIONS_PATTERN = /<!--SUGGESTIONS:?\s*\[[\s\S]*?\]\s*-->/g;
const SUGGESTIONS_CAPTURE = /<!--SUGGESTIONS:?\s*(\[[\s\S]*?\])\s*-->/;

function stripSuggestions(text: string): string {
  return text.replace(SUGGESTIONS_PATTERN, '').trimEnd();
}

function extractInlineSuggestions(text: string): { cleaned: string; suggestions: string[] } {
  const match = text.match(SUGGESTIONS_CAPTURE);
  if (!match) return { cleaned: text, suggestions: [] };

  const cleaned = text.replace(match[0], '').trimEnd();
  try {
    const parsed = JSON.parse(match[1]);
    if (Array.isArray(parsed)) return { cleaned, suggestions: parsed };
  } catch {
    // ignored
  }
  return { cleaned, suggestions: [] };
}

/**
 * Parse a raw SSE chunk buffer into individual events.
 * Returns parsed events and the remaining (incomplete) buffer.
 */
export function parseSSEBuffer(buffer: string): { events: SSEEvent[]; remaining: string } {
  const parts = buffer.split('\n\n');
  const remaining = parts.pop() ?? '';
  const events: SSEEvent[] = [];

  for (const part of parts) {
    if (!part.trim()) continue;

    let eventName = 'message';
    const dataLines: string[] = [];

    for (const line of part.split('\n')) {
      if (line.startsWith('event: ')) {
        eventName = line.slice(7).trim();
      } else if (line.startsWith('data: ')) {
        dataLines.push(line.slice(6));
      }
    }

    if (dataLines.length === 0) continue;
    const dataLine = dataLines.join('\n').trim();

    try {
      const data = JSON.parse(dataLine) as Record<string, unknown>;
      events.push({ event: eventName, data });
    } catch {
      continue;
    }
  }

  return { events, remaining };
}

/**
 * Process parsed SSE events through the provided callbacks.
 * Mutates assistantText and accumulator arrays for blocks/suggestions.
 */
export function processSSEEvent(
  event: SSEEvent,
  state: { assistantText: string; blocks: SSEStructuredBlock[]; suggestions: string[] },
  callbacks: SSECallbacks
): string {
  const { data } = event;

  switch (event.event) {
    case 'chat_start': {
      callbacks.onChatStart?.(data.conversationId as string);
      break;
    }
    case 'text_delta': {
      const chunk = data.text as string;
      state.assistantText += chunk;
      const display = stripSuggestions(state.assistantText);
      callbacks.onTextDelta?.(state.assistantText, display);
      break;
    }
    case 'tool_start': {
      const tool: SSEToolCall = {
        id: (data.id as string) ?? `tool_${Date.now()}`,
        name: (data.name as string) ?? 'unknown',
        label: (data.label as string) ?? (data.name as string) ?? 'Working',
        status: 'running',
      };
      callbacks.onToolStart?.(tool);
      break;
    }
    case 'tool_end': {
      callbacks.onToolEnd?.((data.id as string) ?? '', data.result);
      break;
    }
    case 'structured_block': {
      const block: SSEStructuredBlock = {
        type: (data.type ?? data.blockType) as string,
        data: (data.data ?? data.blockData ?? data) as Record<string, unknown>,
      };
      state.blocks.push(block);
      callbacks.onStructuredBlock?.(block);
      break;
    }
    case 'confirmation_required': {
      callbacks.onConfirmationRequired?.({
        actionId: data.actionId as string,
        action: data.action as string,
        summary: data.summary as string,
        toolName: data.toolName as string,
        toolInput: data.toolInput as Record<string, unknown>,
      });
      break;
    }
    case 'agent_status': {
      callbacks.onAgentStatus?.({
        status: data.status as SSEAgentStatus['status'],
        step: data.step as number,
        maxSteps: data.maxSteps as number,
        reasoning: data.reasoning as string,
      });
      break;
    }
    case 'suggestions': {
      const opts = data.options as string[] | undefined;
      if (Array.isArray(opts)) {
        state.suggestions.push(...opts);
        callbacks.onSuggestions?.(opts);
      }
      break;
    }
    case 'quota_warning': {
      callbacks.onQuotaWarning?.({
        message: data.message as string,
        userPercent: data.userPercent as number,
        orgPercent: data.orgPercent as number,
      });
      break;
    }
    case 'chat_done': {
      const { cleaned, suggestions: inlineSuggestions } = extractInlineSuggestions(
        state.assistantText
      );
      state.assistantText = cleaned;

      const doneSuggestions = [...state.suggestions];
      if (Array.isArray(data.suggestions)) {
        doneSuggestions.push(...(data.suggestions as string[]));
      }
      if (inlineSuggestions.length > 0 && doneSuggestions.length === 0) {
        doneSuggestions.push(...inlineSuggestions);
      }

      const messageId = data.messageId as string | undefined;
      const agentRunId = data.agentRunId as string | undefined;
      const model = data.model as SSEModelInfo | undefined;

      callbacks.onChatDone?.(
        state.assistantText,
        state.blocks.length > 0 ? [...state.blocks] : [],
        doneSuggestions,
        messageId,
        agentRunId,
        model
      );
      break;
    }
    case 'error': {
      callbacks.onError?.(data.message as string);
      break;
    }
  }

  return state.assistantText;
}

/**
 * Read an SSE response body stream and dispatch events via callbacks.
 */
export async function consumeSSEStream(
  body: ReadableStream<Uint8Array>,
  callbacks: SSECallbacks
): Promise<void> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  const state = {
    assistantText: '',
    blocks: [] as SSEStructuredBlock[],
    suggestions: [] as string[],
  };

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const { events, remaining } = parseSSEBuffer(buffer);
      buffer = remaining;

      for (const event of events) {
        processSSEEvent(event, state, callbacks);
      }
    }

    // Final flush — decode any remaining partial UTF-8 bytes
    buffer += decoder.decode();
    if (buffer.trim()) {
      const { events } = parseSSEBuffer(buffer + '\n\n');
      for (const event of events) {
        processSSEEvent(event, state, callbacks);
      }
    }
  } catch (err) {
    if ((err as Error).name !== 'AbortError') {
      const message = err instanceof Error ? err.message : 'Stream connection lost';
      callbacks.onError?.(message);
    }
    throw err;
  } finally {
    reader.releaseLock();
  }
}
