'use client';

import { useState, useCallback, useRef } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export type StructuredBlockType =
  | 'data-table'
  | 'metric-card'
  | 'metric-grid'
  | 'action-card'
  | 'email-draft'
  | 'entity-card'
  | 'chart-summary'
  | 'entity-picker';

export interface StructuredBlock {
  type: StructuredBlockType;
  data: Record<string, unknown>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
  blocks?: StructuredBlock[];
  suggestions?: string[];
}

export interface ToolCall {
  id: string;
  name: string;
  label: string;
  status: 'running' | 'done';
  result?: unknown;
}

export interface PendingAction {
  actionId: string;
  action: string;
  summary: string;
  toolName: string;
  toolInput: Record<string, unknown>;
}

export interface UseDonixChatReturn {
  messages: ChatMessage[];
  streamingText: string;
  activeToolCalls: ToolCall[];
  isStreaming: boolean;
  conversationId: string | null;
  suggestions: string[];
  pendingAction: PendingAction | null;
  sendMessage: (text: string, context?: { pagePath?: string; entityType?: string; entityId?: string }) => Promise<void>;
  clearConversation: () => void;
  confirmAction: () => void;
  rejectAction: () => void;
  retryLastMessage: () => void;
}

export function useDonixChat(): UseDonixChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [activeToolCalls, setActiveToolCalls] = useState<ToolCall[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastUserMessage = useRef<string>('');

  const sendMessage = useCallback(
    async (text: string, context?: { pagePath?: string; entityType?: string; entityId?: string }) => {
      if (isStreaming || !text.trim()) return;

      lastUserMessage.current = text;

      // Add user message immediately
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setStreamingText('');
      setActiveToolCalls([]);
      setSuggestions([]);
      setIsStreaming(true);

      abortRef.current = new AbortController();

      try {
        const response = await fetch(`${API_URL}/api/ai/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            message: text,
            ...(conversationId ? { conversationId } : {}),
            ...(context ? { context } : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let currentConvId = conversationId;
        let assistantText = '';
        const finalToolCalls: ToolCall[] = [];
        const finalBlocks: StructuredBlock[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const parts = buffer.split('\n\n');
          buffer = parts.pop() ?? '';

          for (const part of parts) {
            if (!part.trim()) continue;

            let eventName = 'message';
            let dataLine = '';

            for (const line of part.split('\n')) {
              if (line.startsWith('event: ')) {
                eventName = line.slice(7).trim();
              } else if (line.startsWith('data: ')) {
                dataLine = line.slice(6).trim();
              }
            }

            if (!dataLine) continue;

            let data: Record<string, unknown>;
            try {
              data = JSON.parse(dataLine);
            } catch {
              continue;
            }

            switch (eventName) {
              case 'chat_start': {
                currentConvId = data.conversationId as string;
                setConversationId(currentConvId);
                break;
              }
              case 'text_delta': {
                const chunk = data.text as string;
                assistantText += chunk;
                // Hide <!--SUGGESTIONS...--> from live display (colon optional)
                const display = assistantText.replace(/<!--SUGGESTIONS:?\s*\[[\s\S]*?\]\s*-->/g, '').trimEnd();
                setStreamingText(display);
                break;
              }
              case 'tool_start': {
                const toolCall: ToolCall = {
                  id: data.id as string,
                  name: data.name as string,
                  label: data.label as string,
                  status: 'running',
                };
                finalToolCalls.push(toolCall);
                setActiveToolCalls((prev) => [...prev, toolCall]);
                break;
              }
              case 'tool_end': {
                const id = data.id as string;
                setActiveToolCalls((prev) =>
                  prev.map((tc) =>
                    tc.id === id ? { ...tc, status: 'done', result: data.result } : tc
                  )
                );
                const idx = finalToolCalls.findIndex((tc) => tc.id === id);
                if (idx !== -1) {
                  finalToolCalls[idx] = {
                    ...finalToolCalls[idx],
                    status: 'done',
                    result: data.result,
                  };
                }
                break;
              }
              case 'structured_block': {
                const block: StructuredBlock = {
                  type: (data.type ?? data.blockType) as StructuredBlockType,
                  data: (data.data ?? data.blockData ?? data) as Record<string, unknown>,
                };
                finalBlocks.push(block);
                break;
              }
              case 'confirmation_required': {
                setPendingAction({
                  actionId: data.actionId as string,
                  action: data.action as string,
                  summary: data.summary as string,
                  toolName: data.toolName as string,
                  toolInput: data.toolInput as Record<string, unknown>,
                });
                break;
              }
              case 'chat_done': {
                const doneSuggestions = Array.isArray(data.suggestions) ? data.suggestions as string[] : [];
                // Strip <!--SUGGESTIONS:...--> from streamed text
                const sugMatch = assistantText.match(/<!--SUGGESTIONS:?\s*(\[[\s\S]*?\])\s*-->/);
                if (sugMatch) {
                  assistantText = assistantText.replace(sugMatch[0], '').trimEnd();
                  if (doneSuggestions.length === 0) {
                    try {
                      const parsed = JSON.parse(sugMatch[1]);
                      if (Array.isArray(parsed)) doneSuggestions.push(...parsed);
                    } catch {}
                  }
                }
                const assistantMsg: ChatMessage = {
                  id: `assistant-${Date.now()}`,
                  role: 'assistant',
                  content: assistantText,
                  toolCalls: finalToolCalls.length > 0 ? [...finalToolCalls] : undefined,
                  blocks: finalBlocks.length > 0 ? [...finalBlocks] : undefined,
                  suggestions: doneSuggestions.length > 0 ? doneSuggestions : undefined,
                };
                setMessages((prev) => [...prev, assistantMsg]);
                setSuggestions(doneSuggestions);
                setStreamingText('');
                setActiveToolCalls([]);
                break;
              }
              case 'suggestions': {
                const opts = data.options as string[] | undefined;
                if (Array.isArray(opts)) {
                  setSuggestions(opts);
                }
                break;
              }
              case 'error': {
                const errMsg: ChatMessage = {
                  id: `err-${Date.now()}`,
                  role: 'assistant',
                  content: `Error: ${data.message as string}`,
                };
                setMessages((prev) => [...prev, errMsg]);
                setStreamingText('');
                setActiveToolCalls([]);
                break;
              }
            }
          }
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          const errMsg: ChatMessage = {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content: 'Something went wrong. Please try again.',
          };
          setMessages((prev) => [...prev, errMsg]);
        }
        setStreamingText('');
        setActiveToolCalls([]);
      } finally {
        setIsStreaming(false);
        abortRef.current = null;
      }
    },
    [isStreaming, conversationId]
  );

  const clearConversation = useCallback(() => {
    abortRef.current?.abort();
    setMessages([]);
    setStreamingText('');
    setActiveToolCalls([]);
    setIsStreaming(false);
    setConversationId(null);
    setSuggestions([]);
    setPendingAction(null);
  }, []);

  const confirmAction = useCallback(() => {
    if (!pendingAction) return;
    setPendingAction(null);
    sendMessage('Yes, go ahead and execute that action.');
  }, [pendingAction, sendMessage]);

  const rejectAction = useCallback(() => {
    if (!pendingAction) return;
    setPendingAction(null);
    sendMessage('Cancel that action, do not proceed.');
  }, [pendingAction, sendMessage]);

  const retryLastMessage = useCallback(() => {
    if (lastUserMessage.current && !isStreaming) {
      setMessages(prev => {
        const last = prev[prev.length - 1];
        if (last?.content.startsWith('Error:') || last?.content === 'Something went wrong. Please try again.') {
          return prev.slice(0, -1);
        }
        return prev;
      });
      sendMessage(lastUserMessage.current);
    }
  }, [isStreaming, sendMessage]);

  return {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    conversationId,
    suggestions,
    pendingAction,
    sendMessage,
    clearConversation,
    confirmAction,
    rejectAction,
    retryLastMessage,
  };
}
