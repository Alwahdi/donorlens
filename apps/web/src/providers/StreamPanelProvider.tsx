'use client';

import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react';
import { useStreamChat, type UseStreamChatReturn, type ChatMessage } from '@/hooks/useStreamChat';
import { useStreamContext } from '@/hooks/useStreamContext';
import { aiConversationApi } from '@dl/api';

interface StreamPanelContextValue {
  isOpen: boolean;
  toggleOpen: () => void;
  openPanel: (initialPrompt?: string) => void;
  closePanel: () => void;
  sendAndOpen: (message: string) => void;
  pendingPrompt: string | null;
  clearPendingPrompt: () => void;
  quotaWarning: string | null;
  loadConversation: (id: string) => Promise<void>;
  startNewConversation: () => void;
  chat: UseStreamChatReturn;
}

const StreamPanelContext = createContext<StreamPanelContextValue | undefined>(undefined);

export function StreamPanelProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);
  const chat = useStreamChat();
  const pageContext = useStreamContext();

  const toggleOpen = useCallback(() => setIsOpen((prev) => !prev), []);

  const openPanel = useCallback((initialPrompt?: string) => {
    setIsOpen(true);
    if (initialPrompt) {
      setPendingPrompt(initialPrompt);
    }
  }, []);

  const closePanel = useCallback(() => setIsOpen(false), []);

  const clearPendingPrompt = useCallback(() => setPendingPrompt(null), []);

  const sendAndOpen = useCallback(
    (message: string) => {
      setIsOpen(true);
      chat.sendMessage(message, {
        pagePath: pageContext.pagePath,
        entityType: pageContext.entityType,
        entityId: pageContext.entityId ?? undefined,
      });
    },
    [chat.sendMessage, pageContext]
  );

  const loadConversation = useCallback(
    async (id: string) => {
      chat.setConversationId(id);
      try {
        const apiMessages = await aiConversationApi.getMessages(id);
        const mapped: ChatMessage[] = apiMessages
          .filter((m) => m.role !== 'system')
          .map((m) => ({
            id: m.id,
            role: m.role as 'user' | 'assistant',
            content: m.content,
            model: m.modelName
              ? {
                  tier: m.modelTier ?? '',
                  name: m.modelName,
                  inputTokens: m.inputTokens ?? 0,
                  outputTokens: m.outputTokens ?? 0,
                  costUsd: m.costUsd ?? 0,
                }
              : undefined,
          }));
        chat.setMessages(mapped);
      } catch {
        chat.setMessages([]);
      }
    },
    [chat.setConversationId, chat.setMessages]
  );

  const startNewConversation = useCallback(() => {
    chat.clearConversation();
  }, [chat.clearConversation]);

  const value = useMemo<StreamPanelContextValue>(
    () => ({
      isOpen,
      toggleOpen,
      openPanel,
      closePanel,
      sendAndOpen,
      pendingPrompt,
      clearPendingPrompt,
      quotaWarning: chat.quotaWarning,
      loadConversation,
      startNewConversation,
      chat,
    }),
    [
      isOpen,
      toggleOpen,
      openPanel,
      closePanel,
      sendAndOpen,
      pendingPrompt,
      clearPendingPrompt,
      chat,
      loadConversation,
      startNewConversation,
    ]
  );

  return <StreamPanelContext.Provider value={value}>{children}</StreamPanelContext.Provider>;
}

export function useStreamPanel() {
  const context = useContext(StreamPanelContext);
  if (context === undefined) {
    throw new Error('useStreamPanel must be used within a StreamPanelProvider');
  }
  return context;
}
