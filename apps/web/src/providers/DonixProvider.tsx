'use client';

import { createContext, useContext, useState, useCallback, useMemo, type ReactNode } from 'react';
import { useDonixChat, type UseDonixChatReturn } from '@/hooks/useDonixChat';
import { useDonixContext } from '@/hooks/useDonixContext';

interface DonixContextValue {
  isOpen: boolean;
  toggleOpen: () => void;
  openPanel: () => void;
  closePanel: () => void;
  sendAndOpen: (message: string) => void;
  chat: UseDonixChatReturn;
}

const DonixContext = createContext<DonixContextValue | undefined>(undefined);

export function DonixProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const chat = useDonixChat();
  const pageContext = useDonixContext();

  const toggleOpen = useCallback(() => setIsOpen((prev) => !prev), []);
  const openPanel = useCallback(() => setIsOpen(true), []);
  const closePanel = useCallback(() => setIsOpen(false), []);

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

  const value = useMemo<DonixContextValue>(
    () => ({ isOpen, toggleOpen, openPanel, closePanel, sendAndOpen, chat }),
    [isOpen, toggleOpen, openPanel, closePanel, sendAndOpen, chat]
  );

  return <DonixContext.Provider value={value}>{children}</DonixContext.Provider>;
}

export function useDonix() {
  const context = useContext(DonixContext);
  if (context === undefined) {
    throw new Error('useDonix must be used within a DonixProvider');
  }
  return context;
}
