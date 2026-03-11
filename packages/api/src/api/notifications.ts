import { apiClient } from '../client';
import type {
  Notification,
  NotificationPreference,
  NotificationFilters,
  UpdatePreferenceInput,
  NotificationSettings,
  UpdateSettingsInput,
  NotificationChannel,
  CreateChannelInput,
  UpdateChannelInput,
} from '../types/notifications';

export const notificationApi = {
  async list(filters?: NotificationFilters): Promise<{ data: Notification[]; meta: any }> {
    const params = new URLSearchParams();
    if (filters?.page) params.set('page', String(filters.page));
    if (filters?.limit) params.set('limit', String(filters.limit));
    if (filters?.category) params.set('category', filters.category);
    if (filters?.unreadOnly) params.set('unreadOnly', 'true');
    const qs = params.toString();
    return apiClient.get(`/api/notifications${qs ? `?${qs}` : ''}`) as any;
  },

  async unreadCount(): Promise<{ count: number }> {
    return apiClient.get('/api/notifications/unread-count');
  },

  async markRead(id: string): Promise<void> {
    await apiClient.patch(`/api/notifications/${id}/read`, {});
  },

  async markAllRead(): Promise<void> {
    await apiClient.patch('/api/notifications/read-all', {});
  },

  async deleteNotification(id: string): Promise<void> {
    await apiClient.delete(`/api/notifications/${id}`);
  },

  async getPreferences(): Promise<NotificationPreference[]> {
    return apiClient.get('/api/notifications/preferences');
  },

  async updatePreferences(updates: UpdatePreferenceInput[]): Promise<NotificationPreference[]> {
    return apiClient.put('/api/notifications/preferences', updates);
  },

  async getSettings(): Promise<NotificationSettings> {
    return apiClient.get('/api/notifications/settings');
  },

  async updateSettings(updates: UpdateSettingsInput): Promise<NotificationSettings> {
    return apiClient.put('/api/notifications/settings', updates);
  },

  async listChannels(): Promise<NotificationChannel[]> {
    return apiClient.get('/api/notifications/channels');
  },

  async createChannel(data: CreateChannelInput): Promise<NotificationChannel> {
    return apiClient.post('/api/notifications/channels', data);
  },

  async updateChannel(id: string, data: UpdateChannelInput): Promise<NotificationChannel> {
    return apiClient.put(`/api/notifications/channels/${id}`, data);
  },

  async deleteChannel(id: string): Promise<void> {
    await apiClient.delete(`/api/notifications/channels/${id}`);
  },
};
