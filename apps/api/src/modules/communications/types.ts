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

export interface CampaignStats {
  recipientCount: number;
  sentCount: number;
  openCount: number;
  clickCount: number;
  bounceCount: number;
  unsubscribeCount: number;
  openRate: number;
  clickRate: number;
  bounceRate: number;
}
