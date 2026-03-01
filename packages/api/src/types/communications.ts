export type EmailCampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'failed' | 'canceled';
export type EmailCampaignSendStatus = 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'bounced' | 'failed' | 'unsubscribed';

export interface EmailCampaign {
  id: string;
  organizationId: string;
  name: string;
  subject: string;
  fromName?: string;
  previewText?: string;
  htmlContent: string;
  textContent?: string;
  status: EmailCampaignStatus;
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

export interface EmailCampaignRecord {
  id: string;
  organization_id: string;
  name: string;
  subject: string;
  from_name?: string;
  preview_text?: string;
  html_content: string;
  text_content?: string;
  status: EmailCampaignStatus;
  segment_id?: string;
  recipient_count: number;
  sent_count: number;
  open_count: number;
  click_count: number;
  bounce_count: number;
  unsubscribe_count: number;
  scheduled_at?: string;
  sent_at?: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export function mapEmailCampaign(r: EmailCampaignRecord): EmailCampaign {
  return {
    id: r.id,
    organizationId: r.organization_id,
    name: r.name,
    subject: r.subject,
    fromName: r.from_name,
    previewText: r.preview_text,
    htmlContent: r.html_content,
    textContent: r.text_content,
    status: r.status,
    segmentId: r.segment_id,
    recipientCount: Number(r.recipient_count ?? 0),
    sentCount: Number(r.sent_count ?? 0),
    openCount: Number(r.open_count ?? 0),
    clickCount: Number(r.click_count ?? 0),
    bounceCount: Number(r.bounce_count ?? 0),
    unsubscribeCount: Number(r.unsubscribe_count ?? 0),
    scheduledAt: r.scheduled_at,
    sentAt: r.sent_at,
    createdBy: r.created_by,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export interface EmailCampaignSend {
  id: string;
  campaignId: string;
  contactId: string;
  email: string;
  status: EmailCampaignSendStatus;
  openedAt?: string;
  clickedAt?: string;
  bouncedAt?: string;
  campaignName?: string;
  campaignSubject?: string;
  createdAt: string;
}

export interface EmailCampaignStats {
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

export interface EmailCampaignListFilters {
  page?: number;
  limit?: number;
  search?: string;
  status?: EmailCampaignStatus;
}

export interface CreateEmailCampaignInput {
  name: string;
  subject: string;
  from_name?: string;
  preview_text?: string;
  html_content: string;
  text_content?: string;
  segment_id?: string;
}

export interface UpdateEmailCampaignInput {
  name?: string;
  subject?: string;
  from_name?: string;
  preview_text?: string;
  html_content?: string;
  text_content?: string;
  segment_id?: string | null;
  scheduled_at?: string;
}
