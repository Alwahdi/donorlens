export type EmailCampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'sending'
  | 'sent'
  | 'failed'
  | 'canceled';
export type EmailCampaignSendStatus =
  | 'pending'
  | 'sent'
  | 'delivered'
  | 'opened'
  | 'clicked'
  | 'bounced'
  | 'failed'
  | 'unsubscribed';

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
  contactIds?: string[];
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
  failedCount?: number;
  deliveredCount?: number;
  complaintCount?: number;
  isAbTest?: boolean;
  templateId?: string;
  clonedFrom?: string;
  scheduleTimezone?: string;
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
  contact_ids?: string[] | string;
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
  failed_count?: number;
  delivered_count?: number;
  complaint_count?: number;
  is_ab_test?: boolean;
  template_id?: string;
  cloned_from?: string;
  schedule_timezone?: string;
}

export function mapEmailCampaign(r: EmailCampaignRecord & Record<string, any>): EmailCampaign {
  const failedRaw = r.failedCount ?? r.failed_count;
  const deliveredRaw = r.deliveredCount ?? r.delivered_count;
  const complaintRaw = r.complaintCount ?? r.complaint_count;
  return {
    id: r.id,
    organizationId: r.organizationId ?? r.organization_id,
    name: r.name,
    subject: r.subject,
    fromName: r.fromName ?? r.from_name,
    previewText: r.previewText ?? r.preview_text,
    htmlContent: r.htmlContent ?? r.html_content,
    textContent: r.textContent ?? r.text_content,
    status: r.status,
    segmentId: r.segmentId ?? r.segment_id,
    contactIds: (() => {
      const raw = r.contactIds ?? r.contact_ids;
      if (Array.isArray(raw)) return raw;
      if (typeof raw === 'string')
        try {
          return JSON.parse(raw);
        } catch {
          return undefined;
        }
      return undefined;
    })(),
    recipientCount: Number(r.recipientCount ?? r.recipient_count ?? 0),
    sentCount: Number(r.sentCount ?? r.sent_count ?? 0),
    openCount: Number(r.openCount ?? r.open_count ?? 0),
    clickCount: Number(r.clickCount ?? r.click_count ?? 0),
    bounceCount: Number(r.bounceCount ?? r.bounce_count ?? 0),
    unsubscribeCount: Number(r.unsubscribeCount ?? r.unsubscribe_count ?? 0),
    scheduledAt: r.scheduledAt ?? r.scheduled_at,
    sentAt: r.sentAt ?? r.sent_at,
    createdBy: r.createdBy ?? r.created_by,
    createdAt: r.createdAt ?? r.created_at,
    updatedAt: r.updatedAt ?? r.updated_at,
    failedCount: failedRaw != null ? Number(failedRaw) : undefined,
    deliveredCount: deliveredRaw != null ? Number(deliveredRaw) : undefined,
    complaintCount: complaintRaw != null ? Number(complaintRaw) : undefined,
    isAbTest: r.isAbTest ?? r.is_ab_test,
    templateId: r.templateId ?? r.template_id,
    clonedFrom: r.clonedFrom ?? r.cloned_from,
    scheduleTimezone: r.scheduleTimezone ?? r.schedule_timezone,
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
  failedCount: number;
  deliveredCount: number;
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
  contact_ids?: string[];
}

export interface UpdateEmailCampaignInput {
  name?: string;
  subject?: string;
  from_name?: string;
  preview_text?: string;
  html_content?: string;
  text_content?: string;
  segment_id?: string | null;
  contact_ids?: string[] | null;
  scheduled_at?: string | null;
  schedule_timezone?: string;
}

// Templates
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

export interface CreateEmailTemplateInput {
  name: string;
  description?: string;
  category?: EmailTemplateCategory;
  subject?: string;
  html_content: string;
  text_content?: string;
}

export interface UpdateEmailTemplateInput {
  name?: string;
  description?: string;
  category?: EmailTemplateCategory;
  subject?: string;
  html_content?: string;
  text_content?: string;
}

export interface EmailTemplateListFilters {
  page?: number;
  limit?: number;
  category?: EmailTemplateCategory;
  search?: string;
}

// A/B Testing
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

export interface CreateVariantInput {
  variant_label: string;
  subject: string;
  html_content: string;
  text_content?: string;
  preview_text?: string;
  split_percent: number;
}

// Analytics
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
  topCampaigns: Array<{
    id: string;
    name: string;
    openRate: number;
    clickRate: number;
    sentCount: number;
  }>;
}

// Recipients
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

// Suppression
export type SuppressionReason =
  | 'hard_bounce'
  | 'soft_bounce'
  | 'spam_complaint'
  | 'manual'
  | 'unsubscribe';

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

// Email Validation
export interface EmailValidationResult {
  score: number;
  issues: Array<{
    severity: 'error' | 'warning' | 'info';
    code: string;
    message: string;
  }>;
}
