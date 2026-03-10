'use client';

import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react';
import { useStreamChat, type UseStreamChatReturn } from '@/hooks/useStreamChat';
import { useStreamContext } from '@/hooks/useStreamContext';

interface StreamPanelContextValue {
  isOpen: boolean;
  toggleOpen: () => void;
  openPanel: (initialPrompt?: string) => void;
  closePanel: () => void;
  sendAndOpen: (message: string) => void;
  pendingPrompt: string | null;
  clearPendingPrompt: () => void;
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

  const value = useMemo<StreamPanelContextValue>(
    () => ({
      isOpen,
      toggleOpen,
      openPanel,
      closePanel,
      sendAndOpen,
      pendingPrompt,
      clearPendingPrompt,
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
