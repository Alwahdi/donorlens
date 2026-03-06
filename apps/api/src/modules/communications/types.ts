export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed' | 'canceled';
export type CampaignSendStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'failed' | 'unsubscribed';

export interface Campaign {
  id: string;
  organizationId: string;
  name: string;
  subject: string;
  fromName?: string;
  previewText?: string;
  htmlContent: string;
  textContent?: string;
  status: CampaignStatus;
  segmentId?: string;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  deliveredCount: number;
  complaintCount: number;
  openCount: number;
  clickCount: number;
  bounceCount: number;
  unsubscribeCount: number;
  scheduledAt?: string;
  sentAt?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignSend {
  id: string;
  campaignId: string;
  contactId: string;
  email: string;
  status: CampaignSendStatus;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  sendgridMessageId?: string;
  createdAt: string;
}

export interface CommunicationPreference {
  id: string;
  organizationId: string;
  contactId: string;
  emailOptedOut: boolean;
  optedOutAt?: string;
}

export type EmailTemplateCategory =
  | 'general'
  | 'newsletter'
  | 'announcement'
  | 'fundraising'
  | 'event'
  | 'receipt'
  | 'onboarding'
  | 'follow-up';

export interface EmailTemplate {
  id: string;
  organizationId: string;
  name: string;
  description?: string;
  category: EmailTemplateCategory;
  subject?: string;
  htmlContent: string;
  textContent?: string;
  previewImage?: string;
  isGlobal: boolean;
  usageCount: number;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignStats {
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  deliveredCount: number;
  openCount: number;
  clickCount: number;
  bounceCount: number;
  unsubscribeCount: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
}

export interface CampaignVariant {
  id: string;
  campaignId: string;
  variantLabel: string;
  subject: string;
  htmlContent: string;
  textContent?: string;
  previewText?: string;
  splitPercent: number;
  isWinner: boolean;
  sentCount: number;
  openCount: number;
  clickCount: number;
  bounceCount: number;
  createdAt: string;
}

export interface CommunicationAnalytics {
  totalCampaigns: number;
  totalSent: number;
  totalDelivered: number;
  totalOpened: number;
  totalClicked: number;
  totalBounced: number;
  totalUnsubscribed: number;
  avgOpenRate: number;
  avgClickRate: number;
  avgBounceRate: number;
  campaignsByMonth: Array<{ month: string; count: number; sent: number }>;
  topCampaigns: Array<{ id: string; name: string; openRate: number; clickRate: number; sentCount: number }>;
}

export interface CampaignRecipient {
  id: string;
  contactId: string;
  firstName: string;
  lastName: string;
  email: string;
  status: string;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  deliveredAt?: string;
  isTest: boolean;
}

// ── Suppression ──────────────────────────────────────────────────────────────

export type SuppressionReason = 'hard_bounce' | 'soft_bounce' | 'spam_complaint' | 'manual' | 'unsubscribe';

export interface SuppressionEntry {
  id: string;
  organizationId: string;
  email: string;
  reason: SuppressionReason;
  bounceCount: number;
  source?: string;
  suppressedAt: string;
  expiresAt?: string;
}

export interface SuppressionStats {
  hardBounce: number;
  softBounce: number;
  spamComplaint: number;
  manual: number;
  unsubscribe: number;
  total: number;
}
