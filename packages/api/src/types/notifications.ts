export interface Notification {
  id: string;
  organizationId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
  read: boolean;
  createdAt: string;
}

export type NotificationType = 
  | 'donation_received'
  | 'donor_added'
  | 'campaign_ended'
  | 'goal_reached'
  | 'subscription_expiring'
  | 'verification_required'
  | 'system';

export interface CreateNotificationInput {
  organizationId: string;
  type: NotificationType;
  title: string;
  message: string;
  data?: Record<string, unknown>;
}
