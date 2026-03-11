import { useMutation, useQueryClient } from '@tanstack/react-query';
import { notificationApi } from '../api/notifications';
import { notificationKeys } from './useNotificationQuery';
import type { UpdatePreferenceInput, UpdateSettingsInput } from '../types/notifications';

export function useNotificationMutations() {
  const queryClient = useQueryClient();

  function invalidate() {
    queryClient.invalidateQueries({ queryKey: notificationKeys.all });
  }

  const markRead = useMutation({
    mutationFn: (id: string) => notificationApi.markRead(id),
    onSuccess: invalidate,
  });

  const markAllRead = useMutation({
    mutationFn: () => notificationApi.markAllRead(),
    onSuccess: invalidate,
  });

  const deleteNotification = useMutation({
    mutationFn: (id: string) => notificationApi.deleteNotification(id),
    onSuccess: invalidate,
  });

  const updatePreferences = useMutation({
    mutationFn: (updates: UpdatePreferenceInput[]) => notificationApi.updatePreferences(updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.preferences() });
    },
  });

  const updateSettings = useMutation({
    mutationFn: (updates: UpdateSettingsInput) => notificationApi.updateSettings(updates),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: notificationKeys.settings() });
    },
  });

  return { markRead, markAllRead, deleteNotification, updatePreferences, updateSettings };
}
