'use client';

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { io, Socket } from 'socket.io-client';
import { toast } from 'sonner';
import { useAuth } from '@/providers/AuthProvider';
import { useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '@dl/api';
import type { Notification } from '@dl/api';
import { useNotificationSound } from '@/hooks/useNotificationSound';
import { useDesktopNotifications } from '@/hooks/useDesktopNotifications';

const SOCKET_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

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

const TOAST_CATEGORY_ICONS: Record<string, string> = {
  donations: '\uD83D\uDCB0',
  campaigns: '\uD83C\uDFAF',
  events: '\uD83C\uDF89',
  tasks: '\u2705',
  payments: '\uD83D\uDCB3',
  members: '\uD83D\uDC65',
  onboarding: '\uD83C\uDF1F',
  ai: '\uD83E\uDD16',
  workflows: '\u26A1',
  system: '\uD83D\uDD14',
  contacts: '\uD83D\uDC64',
  imports: '\uD83D\uDCE5',
  communications: '\uD83D\uDCE7',
};

const URGENT_TYPES = new Set([
  'donation_failed',
  'donation_refunded',
  'task_overdue',
  'subscription_payment_failed',
  'verification_rejected',
  'workflow_failed',
]);

const SUCCESS_TYPES = new Set([
  'goal_reached',
  'verification_approved',
  'stripe_connected',
  'task_completed',
]);

function showNotificationToast(notification: Notification) {
  const icon = TOAST_CATEGORY_ICONS[notification.category] || '\uD83D\uDD14';
  const description = notification.message;

  if (URGENT_TYPES.has(notification.type)) {
    toast.error(`${icon} ${notification.title}`, {
      description,
      duration: 6000,
      action: notification.actionUrl
        ? { label: 'View', onClick: () => (window.location.href = notification.actionUrl!) }
        : undefined,
    });
  } else if (SUCCESS_TYPES.has(notification.type)) {
    toast.success(`${icon} ${notification.title}`, {
      description,
      duration: 5000,
      action: notification.actionUrl
        ? { label: 'View', onClick: () => (window.location.href = notification.actionUrl!) }
        : undefined,
    });
  } else {
    toast(`${icon} ${notification.title}`, {
      description,
      duration: 5000,
      action: notification.actionUrl
        ? { label: 'View', onClick: () => (window.location.href = notification.actionUrl!) }
        : undefined,
    });
  }
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [presence, setPresence] = useState<PresenceMap>({});
  const [activityFeed, setActivityFeed] = useState<ActivityEvent[]>([]);
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { play } = useNotificationSound();
  const { show: showDesktopNotification } = useDesktopNotifications();
  const toastQueueRef = useRef<number>(0);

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

      // Sound
      play(notification.type as any);

      // Toast (cap at 3 visible)
      if (toastQueueRef.current < 3) {
        toastQueueRef.current++;
        showNotificationToast(notification);
        setTimeout(() => {
          toastQueueRef.current = Math.max(0, toastQueueRef.current - 1);
        }, 5000);
      }

      // Desktop notification (when tab not focused)
      showDesktopNotification(notification.title, {
        body: notification.message,
        tag: notification.id,
        actionUrl: notification.actionUrl ?? undefined,
      });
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
  }, [user, queryClient, play, showDesktopNotification]);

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
    let cancelled = false;

    notificationApi
      .list({ limit: 30 })
      .then((res) => {
        if (!cancelled && res.data) setNotifications(res.data);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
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
