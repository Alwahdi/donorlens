import { useQuery } from '@tanstack/react-query';
import { notificationApi } from '../api/notifications';
import type { NotificationCategory, NotificationChannel } from '../types/notifications';

export const notificationKeys = {
  all: ['notifications'] as const,
  list: (filters?: { page?: number; category?: string; unreadOnly?: boolean }) =>
    [...notificationKeys.all, 'list', filters] as const,
  unreadCount: () => [...notificationKeys.all, 'unread-count'] as const,
  preferences: () => [...notificationKeys.all, 'preferences'] as const,
  settings: () => [...notificationKeys.all, 'settings'] as const,
  channels: () => [...notificationKeys.all, 'channels'] as const,
};

export function useNotificationListQuery(
  page = 1,
  limit = 30,
  category?: NotificationCategory,
  unreadOnly?: boolean
) {
  return useQuery({
    queryKey: notificationKeys.list({ page, category, unreadOnly }),
    queryFn: () => notificationApi.list({ page, limit, category, unreadOnly }),
  });
}

export function useUnreadCountQuery() {
  return useQuery({
    queryKey: notificationKeys.unreadCount(),
    queryFn: () => notificationApi.unreadCount(),
    refetchInterval: 30_000,
  });
}

export function useNotificationPreferencesQuery() {
  return useQuery({
    queryKey: notificationKeys.preferences(),
    queryFn: () => notificationApi.getPreferences(),
    staleTime: Infinity,
  });
}

export function useNotificationSettingsQuery() {
  return useQuery({
    queryKey: notificationKeys.settings(),
    queryFn: () => notificationApi.getSettings(),
    staleTime: Infinity,
  });
}

export function useNotificationChannelsQuery() {
  return useQuery<NotificationChannel[]>({
    queryKey: notificationKeys.channels(),
    queryFn: () => notificationApi.listChannels(),
    staleTime: 60_000,
  });
}
