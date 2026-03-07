'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/providers/AuthProvider';
import { useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@dl/api';
import type { Notification } from '@dl/api';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotification: (id: string) => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const organizationId = user?.organizationId;

  useEffect(() => {
    if (!user) return;

    const newSocket = io(SOCKET_URL, {
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    newSocket.on('connect', () => setConnected(true));
    newSocket.on('disconnect', () => setConnected(false));

    newSocket.on('notification', (notification: Notification) => {
      setNotifications(prev => [notification, ...prev].slice(0, 100));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    setSocket(newSocket);

    return () => {
      newSocket.disconnect();
    };
  }, [user, queryClient]);

  useEffect(() => {
    if (!socket || !organizationId) return;

    socket.emit('join-org', organizationId);

    return () => {
      socket.emit('leave-org', organizationId);
    };
  }, [socket, organizationId]);

  // Load initial notifications
  useEffect(() => {
    if (!user) return;

    notificationApi.list({ limit: 30 })
      .then(res => {
        if (res.data) setNotifications(res.data);
      })
      .catch(() => {});
  }, [user]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await notificationApi.markRead(id);
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read: true } : n)
      );
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const markAllAsRead = useCallback(async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const clearNotification = useCallback(async (id: string) => {
    try {
      await notificationApi.deleteNotification(id);
      setNotifications(prev => prev.filter(n => n.id !== id));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <SocketContext.Provider value={{
      socket,
      connected,
      notifications,
      unreadCount,
      markAsRead,
      markAllAsRead,
      clearNotification,
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return context;
}
