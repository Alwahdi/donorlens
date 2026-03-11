export interface Notification {
  id: string;
  organizationId: string;
  userId: string | null;
  actorId: string | null;
  type: NotificationType;
  category: NotificationCategory;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  actionUrl?: string | null;
  read: boolean;
  groupKey?: string | null;
  groupCount?: number;
  createdAt: string;
}

export type NotificationCategory =
  | 'donations'
  | 'contacts'
  | 'campaigns'
  | 'events'
  | 'tasks'
  | 'payments'
  | 'members'
  | 'onboarding'
  | 'imports'
  | 'workflows'
  | 'communications'
  | 'ai'
  | 'system';

export type NotificationType =
  | 'donation_received'
  | 'donation_failed'
  | 'donation_refunded'
  | 'donor_added'
  | 'campaign_ended'
  | 'goal_reached'
  | 'attendee_registered'
  | 'task_overdue'
  | 'task_completed'
  | 'member_invited'
  | 'member_removed'
  | 'verification_approved'
  | 'verification_rejected'
  | 'verification_info_requested'
  | 'stripe_connected'
  | 'subscription_payment_failed'
  | 'offline_payment_reported'
  | 'offline_payment_confirmed'
  | 'ai_insight'
  | 'workflow_failed'
  | 'system';

export interface NotificationPreference {
  category: NotificationCategory;
  inApp: boolean;
  email: boolean;
}

export interface NotificationFilters {
  page?: number;
  limit?: number;
  category?: NotificationCategory;
  unreadOnly?: boolean;
}

export interface UpdatePreferenceInput {
  category: NotificationCategory;
  inApp?: boolean;
  email?: boolean;
}

export interface NotificationSettings {
  soundEnabled: boolean;
  desktopEnabled: boolean;
  quietHoursEnabled: boolean;
  quietStart: string;
  quietEnd: string;
  digestFrequency: 'off' | 'daily' | 'weekly';
  frequencyCapPerHour: number;
}

export type UpdateSettingsInput = Partial<NotificationSettings>;

export type NotificationChannelType = 'slack' | 'teams' | 'webhook' | 'email';

export interface NotificationChannel {
  id: string;
  name: string;
  type: NotificationChannelType;
  config: Record<string, string>;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateChannelInput {
  name: string;
  type: NotificationChannelType;
  config: Record<string, string>;
  enabled?: boolean;
}

export interface UpdateChannelInput {
  name?: string;
  config?: Record<string, string>;
  enabled?: boolean;
}
