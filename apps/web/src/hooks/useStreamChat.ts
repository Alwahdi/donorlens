'use client';

import { useState, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import {
  consumeSSEStream,
  type SSEToolCall,
  type SSEStructuredBlock,
  type SSEPendingAction,
  type SSEAgentStatus,
  type SSEModelInfo,
} from '@/lib/sse-stream-parser';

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

export interface ModelInfo {
  tier: string;
  name: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
  blocks?: StructuredBlock[];
  suggestions?: string[];
  messageId?: string;
  model?: ModelInfo;
  agentStatus?: {
    status: 'executing' | 'paused' | 'completed';
    step: number;
    maxSteps: number;
    reasoning: string;
  };
  agentRunId?: string;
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

export interface UseStreamChatReturn {
  messages: ChatMessage[];
  streamingText: string;
  activeToolCalls: ToolCall[];
  isStreaming: boolean;
  conversationId: string | null;
  suggestions: string[];
  pendingAction: PendingAction | null;
  quotaWarning: string | null;
  sendMessage: (
    text: string,
    context?: { pagePath?: string; entityType?: string; entityId?: string }
  ) => Promise<void>;
  clearConversation: () => void;
  confirmAction: () => void;
  rejectAction: () => void;
  retryLastMessage: () => void;
  setMessages: React.Dispatch<React.SetStateAction<ChatMessage[]>>;
  setConversationId: React.Dispatch<React.SetStateAction<string | null>>;
}

export function useStreamChat(): UseStreamChatReturn {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [streamingText, setStreamingText] = useState('');
  const [activeToolCalls, setActiveToolCalls] = useState<ToolCall[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [quotaWarning, setQuotaWarning] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const lastUserMessage = useRef<string>('');
  const conversationIdRef = useRef<string | null>(conversationId);
  conversationIdRef.current = conversationId;

  const sendMessage = useCallback(
    async (
      text: string,
      context?: { pagePath?: string; entityType?: string; entityId?: string }
    ) => {
      if (isStreaming || !text.trim()) return;

      lastUserMessage.current = text;
      const currentConversationId = conversationIdRef.current;

      const userMsg: ChatMessage = {
        id: `user-${Date.now()}`,
        role: 'user',
        content: text,
      };
      setMessages((prev) => [...prev, userMsg]);
      setStreamingText('');
      setActiveToolCalls([]);
      setSuggestions([]);
      setQuotaWarning(null);
      setIsStreaming(true);

      abortRef.current = new AbortController();
      const finalToolCalls: ToolCall[] = [];
      const finalBlocks: StructuredBlock[] = [];

      try {
        const csrfToken = document.cookie.match(/(?:^|;\s*)dl_csrf_token=([^;]+)/)?.[1];
        const response = await fetch(`${API_URL}/api/ai/chat/stream`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(csrfToken ? { 'x-csrf-token': decodeURIComponent(csrfToken) } : {}),
          },
          credentials: 'include',
          body: JSON.stringify({
            message: text,
            ...(currentConversationId ? { conversationId: currentConversationId } : {}),
            ...(context ? { context } : {}),
          }),
          signal: abortRef.current.signal,
        });

        if (!response.ok || !response.body) {
          throw new Error(`HTTP ${response.status}`);
        }

        await consumeSSEStream(response.body, {
          onChatStart(convId) {
            setConversationId(convId);
          },
          onTextDelta(_full, display) {
            setStreamingText(display);
          },
          onToolStart(tool) {
            const tc: ToolCall = { ...tool };
            finalToolCalls.push(tc);
            setActiveToolCalls((prev) => [...prev, tc]);
          },
          onToolEnd(toolId, result) {
            setActiveToolCalls((prev) =>
              prev.map((tc) => (tc.id === toolId ? { ...tc, status: 'done', result } : tc))
            );
            const idx = finalToolCalls.findIndex((tc) => tc.id === toolId);
            if (idx !== -1) {
              finalToolCalls[idx] = { ...finalToolCalls[idx], status: 'done', result };
            }
          },
          onStructuredBlock(block) {
            finalBlocks.push(block as StructuredBlock);
          },
          onConfirmationRequired(action) {
            setPendingAction(action);
          },
          onAgentStatus(agentStatus) {
            // Update the last message with agent status for progress display
            setMessages((prev) => {
              if (prev.length === 0) return prev;
              const last = prev[prev.length - 1];
              if (last.role !== 'assistant') return prev;
              return [...prev.slice(0, -1), { ...last, agentStatus }];
            });
          },
          onSuggestions(opts) {
            setSuggestions(opts);
          },
          onQuotaWarning(data) {
            setQuotaWarning(data.message);
            toast.warning(data.message);
          },
          onChatDone(finalText, blocks, doneSuggestions, messageId, agentRunId, model) {
            const assistantMsg: ChatMessage = {
              id: `assistant-${Date.now()}`,
              role: 'assistant',
              content: finalText,
              toolCalls: finalToolCalls.length > 0 ? [...finalToolCalls] : undefined,
              blocks: blocks.length > 0 ? (blocks as StructuredBlock[]) : undefined,
              suggestions: doneSuggestions.length > 0 ? doneSuggestions : undefined,
              messageId,
              model: model as ModelInfo | undefined,
              agentRunId,
            };
            setMessages((prev) => [...prev, assistantMsg]);
            setSuggestions(doneSuggestions);
            setStreamingText('');
            setActiveToolCalls([]);
          },
          onError(message) {
            const errMsg: ChatMessage = {
              id: `err-${Date.now()}`,
              role: 'assistant',
              content: `Error: ${message}`,
            };
            setMessages((prev) => [...prev, errMsg]);
            setStreamingText('');
            setActiveToolCalls([]);
          },
        });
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
    [isStreaming]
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
    setQuotaWarning(null);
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
      setMessages((prev) => {
        const last = prev[prev.length - 1];
        if (
          last?.content.startsWith('Error:') ||
          last?.content === 'Something went wrong. Please try again.'
        ) {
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
    quotaWarning,
    sendMessage,
    clearConversation,
    confirmAction,
    rejectAction,
    retryLastMessage,
    setMessages,
    setConversationId,
  };
}
