'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/providers/AuthProvider';
import { useQueryClient } from '@tanstack/react-query';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface Notification {
  id: string;
  organizationId: string;
  userId: string | null;
  type: string;
  category: string;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  actionUrl?: string | null;
  read: boolean;
  createdAt: string;
}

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

    const newSocket = io(API_URL, {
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

    fetch(`${API_URL}/api/notifications?limit=30`, { credentials: 'include' })
      .then(res => res.json())
      .then(json => {
        if (json.data) setNotifications(json.data);
      })
      .catch(() => {});
  }, [user]);

  const markAsRead = useCallback(async (id: string) => {
    try {
      await fetch(`${API_URL}/api/notifications/${id}/read`, {
        method: 'PATCH',
        credentials: 'include',
      });
      setNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read: true } : n)
      );
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const markAllAsRead = useCallback(async () => {
    try {
      await fetch(`${API_URL}/api/notifications/read-all`, {
        method: 'PATCH',
        credentials: 'include',
      });
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const clearNotification = useCallback(async (id: string) => {
    try {
      await fetch(`${API_URL}/api/notifications/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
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
