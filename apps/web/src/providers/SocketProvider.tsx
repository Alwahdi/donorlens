'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from '@/providers/AuthProvider';
import { useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@dl/api';
import type { Notification } from '@dl/api';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

export interface ActivityEvent {
  type: string;
  action: 'created' | 'updated' | 'deleted';
  entityId: string;
  summary: string;
  userId: string;
  userName: string;
  timestamp: string;
}

export interface EntityChange {
  entityType: string;
  entityId: string;
  action: 'created' | 'updated' | 'deleted';
  timestamp: string;
}

export type PresenceMap = Record<string, { userId: string; userName: string }[]>;

interface SocketContextType {
  socket: Socket | null;
  connected: boolean;
  notifications: Notification[];
  unreadCount: number;
  markAsRead: (id: string) => void;
  markAllAsRead: () => void;
  clearNotification: (id: string) => void;
  presence: PresenceMap;
  activityFeed: ActivityEvent[];
  viewEntity: (entityType: string, entityId: string) => void;
  leaveEntity: () => void;
}

const SocketContext = createContext<SocketContextType | undefined>(undefined);

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [presence, setPresence] = useState<PresenceMap>({});
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);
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
      setNotifications((prev) => [notification, ...prev].slice(0, 100));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    });

    newSocket.on('presence:update', (data: PresenceMap) => {
      setPresence(data);
    });

    newSocket.on('activity:new', (event: ActivityEvent) => {
      setActivityFeed((prev) => [event, ...prev].slice(0, 50));
    });

    newSocket.on('entity:change', (change: EntityChange) => {
      const keyMap: Record<string, string> = {
        donation: 'donations',
        contact: 'contacts',
        campaign: 'campaigns',
        event: 'events',
        task: 'tasks',
        workflow: 'workflows',
        form: 'forms',
      };
      const queryKey = keyMap[change.entityType];
      if (queryKey) {
        queryClient.invalidateQueries({ queryKey: [queryKey] });
        queryClient.invalidateQueries({ queryKey: [queryKey, change.entityId] });
      }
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

    notificationApi
      .list({ limit: 30 })
      .then((res) => {
        if (res.data) setNotifications(res.data);
      })
      .catch(() => {});
  }, [user]);

  const markAsRead = useCallback(
    async (id: string) => {
      try {
        await notificationApi.markRead(id);
        setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      } catch {}
    },
    [queryClient]
  );

  const markAllAsRead = useCallback(async () => {
    try {
      await notificationApi.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    } catch {}
  }, [queryClient]);

  const clearNotification = useCallback(
    async (id: string) => {
      try {
        await notificationApi.deleteNotification(id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        queryClient.invalidateQueries({ queryKey: ['notifications'] });
      } catch {}
    },
    [queryClient]
  );

  const unreadCount = notifications.filter((n) => !n.read).length;

  const viewEntity = useCallback(
    (entityType: string, entityId: string) => {
      socket?.emit('presence:view', { entityType, entityId });
    },
    [socket]
  );

  const leaveEntity = useCallback(() => {
    socket?.emit('presence:leave');
  }, [socket]);

  return (
    <SocketContext.Provider
      value={{
        socket,
        connected,
        notifications,
        unreadCount,
        markAsRead,
        markAllAsRead,
        clearNotification,
        presence,
        activityFeed,
        viewEntity,
        leaveEntity,
      }}
    >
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
