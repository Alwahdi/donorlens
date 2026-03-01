'use client';

import { useState, useCallback, useRef } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
}

export interface ToolCall {
  id: string;
  name: string;
  label: string;
  status: 'running' | 'done';
  result?: unknown;
}

export interface UseDonixChatReturn {
  messages: ChatMessage[];
  streamingText: string;
  activeToolCalls: ToolCall[];
  isStreaming: boolean;
  conversationId: string | null;
  sendMessage: (text: string) => Promise<void>;
  clearConversation: () => void;
}

export function useDonixChat(): UseDonixChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [activeToolCalls, setActiveToolCalls] = useState<ToolCall[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const sendMessage = useCallback(
    async (text: string) => {
      if (isStreaming || !text.trim()) return;

      // Add user message immediately
      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setStreamingText('');
      setActiveToolCalls([]);
      setIsStreaming(true);

      abortRef.current = new AbortController();

      try {
        const response = await fetch(`${API_URL}/api/ai/chat/stream`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ message: text, ...(conversationId ? { conversationId } : {}) }),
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
                setStreamingText((prev) => prev + chunk);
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
              case 'chat_done': {
                // Finalize assistant message
                const assistantMsg: ChatMessage = {
                  id: `assistant-${Date.now()}`,
                  role: 'assistant',
                  content: assistantText,
                  toolCalls: finalToolCalls.length > 0 ? [...finalToolCalls] : undefined,
                };
                setMessages((prev) => [...prev, assistantMsg]);
                setStreamingText('');
                setActiveToolCalls([]);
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
  }, []);

  return {
    messages,
    streamingText,
    activeToolCalls,
    isStreaming,
    conversationId,
    sendMessage,
    clearConversation,
  };
}
