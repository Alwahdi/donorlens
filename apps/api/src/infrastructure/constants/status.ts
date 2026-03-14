/**
 * Centralized status constants for the DonorLens v2 API.
 *
 * These typed const objects replace magic strings scattered across service files.
 * Each mirrors the exact values accepted by the corresponding Zod schemas and DB columns.
 */

// ── Donors / Contacts ───────────────────────────────────────────────

export const DonorStatus = {
  ACTIVE: 'active',
  LAPSED: 'lapsed',
  PROSPECT: 'prospect',
  INACTIVE: 'inactive',
} as const;

export type DonorStatusType = (typeof DonorStatus)[keyof typeof DonorStatus];

// ── Campaigns ────────────────────────────────────────────────────────

export const CampaignStatus = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  PAUSED: 'paused',
  COMPLETED: 'completed',
} as const;

export type CampaignStatusType = (typeof CampaignStatus)[keyof typeof CampaignStatus];

export const CampaignType = {
  ANNUAL: 'Annual',
  SPECIAL: 'Special',
  PROGRAM: 'Program',
  CAPITAL: 'Capital',
} as const;

export type CampaignTypeType = (typeof CampaignType)[keyof typeof CampaignType];

// ── Donations ────────────────────────────────────────────────────────

export const DonationStatus = {
  PENDING: 'pending',
  COMPLETED: 'completed',
  FAILED: 'failed',
  REFUNDED: 'refunded',
} as const;

export type DonationStatusType = (typeof DonationStatus)[keyof typeof DonationStatus];

// ── Payments ─────────────────────────────────────────────────────────

export const PaymentStatus = {
  PENDING: 'pending',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  REFUNDED: 'refunded',
  PARTIALLY_REFUNDED: 'partially_refunded',
  REQUIRES_ACTION: 'requires_action',
} as const;

export type PaymentStatusType = (typeof PaymentStatus)[keyof typeof PaymentStatus];

// ── Events ───────────────────────────────────────────────────────────

export const EventStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
} as const;

export type EventStatusType = (typeof EventStatus)[keyof typeof EventStatus];

export const EventType = {
  GALA: 'gala',
  AUCTION: 'auction',
  WALK_RUN: 'walk_run',
  VIRTUAL: 'virtual',
  CONFERENCE: 'conference',
  OTHER: 'other',
} as const;

export type EventTypeType = (typeof EventType)[keyof typeof EventType];

export const AttendeeStatus = {
  REGISTERED: 'registered',
  CHECKED_IN: 'checked_in',
  CANCELLED: 'cancelled',
  NO_SHOW: 'no_show',
} as const;

export type AttendeeStatusType = (typeof AttendeeStatus)[keyof typeof AttendeeStatus];

export const InvitationStatus = {
  PENDING: 'pending',
  SENT: 'sent',
  DELIVERED: 'delivered',
  OPENED: 'opened',
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  MAYBE: 'maybe',
  EXPIRED: 'expired',
} as const;

export type InvitationStatusType = (typeof InvitationStatus)[keyof typeof InvitationStatus];

// ── Onboarding / Verification ────────────────────────────────────────

export const VerificationStatus = {
  UNVERIFIED: 'unverified',
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected',
  SUSPENDED: 'suspended',
} as const;

export type VerificationStatusType = (typeof VerificationStatus)[keyof typeof VerificationStatus];

export const NonprofitType = {
  C3: '501c3',
  C4: '501c4',
  FISCAL_SPONSOR: 'fiscal_sponsor',
  OTHER: 'other',
} as const;

export type NonprofitTypeType = (typeof NonprofitType)[keyof typeof NonprofitType];

// ── Recurring Donations ──────────────────────────────────────────────

export const RecurringStatus = {
  ACTIVE: 'active',
  PAST_DUE: 'past_due',
  PAUSED: 'paused',
  CANCELED: 'canceled',
  INCOMPLETE: 'incomplete',
  UNPAID: 'unpaid',
} as const;

export type RecurringStatusType = (typeof RecurringStatus)[keyof typeof RecurringStatus];

export const RecurringFrequency = {
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  ANNUALLY: 'annually',
} as const;

export type RecurringFrequencyType = (typeof RecurringFrequency)[keyof typeof RecurringFrequency];

export const DunningStage = {
  GENTLE_REMINDER: 'gentle_reminder',
  URGENT: 'urgent',
  FINAL_NOTICE: 'final_notice',
  CANCELED: 'canceled',
} as const;

export type DunningStageType = (typeof DunningStage)[keyof typeof DunningStage];

// ── Workflows ────────────────────────────────────────────────────────

export const WorkflowStatus = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  PAUSED: 'paused',
  ARCHIVED: 'archived',
} as const;

export type WorkflowStatusType = (typeof WorkflowStatus)[keyof typeof WorkflowStatus];

export const WorkflowTriggerType = {
  EVENT: 'event',
  SCHEDULE: 'schedule',
  SEGMENT_ENTER: 'segment_enter',
  MANUAL: 'manual',
} as const;

export type WorkflowTriggerTypeType =
  (typeof WorkflowTriggerType)[keyof typeof WorkflowTriggerType];

// ── Communications (Email Campaigns) ─────────────────────────────────

export const EmailCampaignStatus = {
  DRAFT: 'draft',
  SCHEDULED: 'scheduled',
  SENDING: 'sending',
  SENT: 'sent',
  FAILED: 'failed',
  CANCELED: 'canceled',
} as const;

export type EmailCampaignStatusType =
  (typeof EmailCampaignStatus)[keyof typeof EmailCampaignStatus];

// ── Pledges ──────────────────────────────────────────────────────────

export const PledgeStatus = {
  ACTIVE: 'active',
  FULFILLED: 'fulfilled',
  OVERDUE: 'overdue',
  CANCELLED: 'cancelled',
  WRITTEN_OFF: 'written_off',
} as const;

export type PledgeStatusType = (typeof PledgeStatus)[keyof typeof PledgeStatus];

export const PledgeSchedule = {
  ONE_TIME: 'one_time',
  MONTHLY: 'monthly',
  QUARTERLY: 'quarterly',
  ANNUAL: 'annual',
} as const;

export type PledgeScheduleType = (typeof PledgeSchedule)[keyof typeof PledgeSchedule];

export const InstallmentStatus = {
  PENDING: 'pending',
  PAID: 'paid',
  OVERDUE: 'overdue',
} as const;

export type InstallmentStatusType = (typeof InstallmentStatus)[keyof typeof InstallmentStatus];

// ── Tasks ────────────────────────────────────────────────────────────

export const TaskStatus = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  COMPLETED: 'completed',
  CANCELED: 'canceled',
} as const;

export type TaskStatusType = (typeof TaskStatus)[keyof typeof TaskStatus];

export const TaskPriority = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  URGENT: 'urgent',
} as const;

export type TaskPriorityType = (typeof TaskPriority)[keyof typeof TaskPriority];

// ── Matching Gifts ───────────────────────────────────────────────────

export const MatchingGiftStatus = {
  PENDING: 'pending',
  SUBMITTED: 'submitted',
  APPROVED: 'approved',
  RECEIVED: 'received',
  DENIED: 'denied',
  EXPIRED: 'expired',
} as const;

export type MatchingGiftStatusType = (typeof MatchingGiftStatus)[keyof typeof MatchingGiftStatus];

// ── Tax Receipts ─────────────────────────────────────────────────────

export const TaxReceiptStatus = {
  GENERATED: 'generated',
  SENT: 'sent',
  FAILED: 'failed',
  DOWNLOADED: 'downloaded',
} as const;

export type TaxReceiptStatusType = (typeof TaxReceiptStatus)[keyof typeof TaxReceiptStatus];

// ── Forms ────────────────────────────────────────────────────────────

export const FormStatus = {
  DRAFT: 'draft',
  ACTIVE: 'active',
  ARCHIVED: 'archived',
} as const;

export type FormStatusType = (typeof FormStatus)[keyof typeof FormStatus];

export const FormType = {
  DONATION: 'donation',
  EVENT_REGISTRATION: 'event_registration',
  CONTACT: 'contact',
} as const;

export type FormTypeType = (typeof FormType)[keyof typeof FormType];

// ── Offline Payments ─────────────────────────────────────────────────

export const OfflinePaymentStatus = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  REJECTED: 'rejected',
} as const;

export type OfflinePaymentStatusType =
  (typeof OfflinePaymentStatus)[keyof typeof OfflinePaymentStatus];

export const OfflineMethod = {
  ZELLE: 'zelle',
  VENMO: 'venmo',
  PAYPAL: 'paypal',
  CASH: 'cash',
  CHECK: 'check',
} as const;

export type OfflineMethodType = (typeof OfflineMethod)[keyof typeof OfflineMethod];

// ── Import / Export ──────────────────────────────────────────────────

export const ImportJobStatus = {
  PENDING: 'pending',
  READY: 'ready',
  PROCESSING: 'processing',
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;

export type ImportJobStatusType = (typeof ImportJobStatus)[keyof typeof ImportJobStatus];

export const ImportEntityType = {
  CONTACTS: 'contacts',
  DONATIONS: 'donations',
  CAMPAIGNS: 'campaigns',
  EVENTS: 'events',
} as const;

export type ImportEntityTypeType = (typeof ImportEntityType)[keyof typeof ImportEntityType];

export const DuplicateStrategy = {
  SKIP: 'skip',
  UPDATE: 'update',
  CREATE: 'create',
} as const;

export type DuplicateStrategyType = (typeof DuplicateStrategy)[keyof typeof DuplicateStrategy];

// ── Reports ──────────────────────────────────────────────────────────

export const ReportRunStatus = {
  PENDING: 'pending',
  RUNNING: 'running',
  COMPLETED: 'completed',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
} as const;

export type ReportRunStatusType = (typeof ReportRunStatus)[keyof typeof ReportRunStatus];

// ── Support Tickets ──────────────────────────────────────────────────

export const SupportTicketStatus = {
  OPEN: 'open',
  IN_PROGRESS: 'in_progress',
  PENDING: 'pending',
  RESOLVED: 'resolved',
  CLOSED: 'closed',
} as const;

export type SupportTicketStatusType =
  (typeof SupportTicketStatus)[keyof typeof SupportTicketStatus];

// ── Knowledge Base ───────────────────────────────────────────────────

export const ArticleStatus = {
  DRAFT: 'draft',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
} as const;

export type ArticleStatusType = (typeof ArticleStatus)[keyof typeof ArticleStatus];

// ── Webhooks ─────────────────────────────────────────────────────────

export const WebhookDeliveryStatus = {
  FAILED: 'failed',
  DEAD: 'dead',
} as const;

export type WebhookDeliveryStatusType =
  (typeof WebhookDeliveryStatus)[keyof typeof WebhookDeliveryStatus];

// ── AI Analytics ─────────────────────────────────────────────────────

export const ExperimentStatus = {
  DRAFT: 'draft',
  RUNNING: 'running',
  PAUSED: 'paused',
  COMPLETED: 'completed',
} as const;

export type ExperimentStatusType = (typeof ExperimentStatus)[keyof typeof ExperimentStatus];

// ── Billing ──────────────────────────────────────────────────────────

export const BillingPlan = {
  STARTER: 'starter',
  GROWTH: 'growth',
  ENTERPRISE: 'enterprise',
} as const;

export type BillingPlanType = (typeof BillingPlan)[keyof typeof BillingPlan];

// ── SSO ──────────────────────────────────────────────────────────────

export const SSOProviderType = {
  SAML: 'saml',
  OIDC: 'oidc',
} as const;

export type SSOProviderTypeType = (typeof SSOProviderType)[keyof typeof SSOProviderType];

// ── Compliance ───────────────────────────────────────────────────────

export const ComplianceRequestType = {
  EXPORT: 'export',
  ERASURE: 'erasure',
} as const;

export type ComplianceRequestTypeType =
  (typeof ComplianceRequestType)[keyof typeof ComplianceRequestType];

// ── Org Roles ────────────────────────────────────────────────────────

export const OrgRole = {
  ADMIN: 'admin',
  MEMBER: 'member',
  VIEWER: 'viewer',
} as const;

export type OrgRoleType = (typeof OrgRole)[keyof typeof OrgRole];

// ── Bulk Operations ──────────────────────────────────────────────────

export const BulkOperationStatus = {
  COMPLETED: 'completed',
  FAILED: 'failed',
} as const;

export type BulkOperationStatusType =
  (typeof BulkOperationStatus)[keyof typeof BulkOperationStatus];
