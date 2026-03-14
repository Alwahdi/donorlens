import { Kysely, PostgresDialect, CamelCasePlugin, type Generated, type ColumnType } from 'kysely';
import { pool } from './client.js';
import { logger } from '../observability/logger.js';
import type { Organization, User, Contact, Campaign, Donation } from '@dl/shared/types';

// Extended database types with new tables
export interface Database {
  organizations: Organization & {
    deleted_at: Date | null;
    created_by: string | null;
    updated_by: string | null;
    branding: ColumnType<
      Record<string, unknown>,
      Record<string, unknown> | undefined,
      Record<string, unknown> | undefined
    >;
  };
  users: User & {
    deleted_at: Date | null;
  };
  contacts: Contact & {
    deleted_at: Date | null;
    created_by: string | null;
    updated_by: string | null;
  };
  campaigns: Campaign & {
    deleted_at: Date | null;
    created_by: string | null;
    updated_by: string | null;
    is_template: ColumnType<boolean, boolean | undefined, boolean | undefined>;
    template_name: string | null;
    branding_overrides: ColumnType<
      Record<string, unknown> | null,
      Record<string, unknown> | null | undefined,
      Record<string, unknown> | null | undefined
    >;
  };
  donations: Donation;
  events: EventRow;
  event_tickets: EventTicketRow;
  event_attendees: EventAttendeeRow;
  event_invitations: EventInvitationRow;
  // Enterprise features
  feature_flags: FeatureFlag;
  org_feature_flags: OrgFeatureFlagRow;
  audit_logs: AuditLog;
  idempotency_keys: IdempotencyKey;

  // Payments
  stripe_accounts: StripeAccountRow;
  payment_records: PaymentRecordRow;
  stripe_webhook_events: StripeWebhookEventRow;
  subscriptions: SubscriptionRow;
  saved_payment_methods: SavedPaymentMethodRow;

  // Reporting Engine
  report_definitions: ReportDefinitionRow;
  report_runs: ReportRunRow;
  report_exports: ReportExportRow;
  report_schedules: ReportScheduleRow;

  // Materialized views (queryable as read-only tables via Kysely)
  mv_donor_ytd: MvDonorYtdRow;
  mv_lybunt: MvLybuntRow;
  mv_sybunt: MvSybuntRow;
  mv_campaign_roi: MvCampaignRoiRow;
  mv_donor_retention: MvDonorRetentionRow;
  mv_giving_frequency: MvGivingFrequencyRow;

  // Platform administration
  platform_admins: PlatformAdminRow;
  admin_audit_logs: AdminAuditLogRow;

  // Other tables
  sessions: Session;
  api_keys: ApiKeyRow;
  webhooks: Webhook;
  webhook_deliveries: WebhookDelivery;

  // Notifications
  notifications: NotificationRow;
  notification_preferences: NotificationPreferenceRow;

  // Support System
  supportTickets: SupportTicketRow;
  supportTicketMessages: SupportTicketMessageRow;
  supportChatSessions: SupportChatSessionRow;
  supportChatMessages: SupportChatMessageRow;
  supportSlaPolicies: SupportSlaPolicyRow;
  supportAgents: SupportAgentRow;

  // Contact Interactions
  contact_interactions: ContactInteractionRow;

  // App Updates / Changelog
  app_updates: AppUpdateRow;

  // Segments
  segments: SegmentRow;
  segment_members: SegmentMemberRow;
  segment_templates: SegmentTemplateRow;

  // Tasks
  tasks: TaskRow;

  // AI Insights
  ai_insights: AiInsightRow;

  // Workflows
  workflows: WorkflowRow;
  workflow_runs: WorkflowRunRow;

  // Communications
  email_campaigns: EmailCampaignRow;
  email_campaign_sends: EmailCampaignSendRow;
  communication_preferences: CommunicationPreferenceRow;
  email_templates: EmailTemplateRow;
  email_campaign_variants: EmailCampaignVariantRow;
  email_suppression_list: EmailSuppressionListRow;

  // Dashboard Layouts
  dashboard_layouts: DashboardLayoutRow;

  // Ontology
  entity_relationships: EntityRelationshipRow;
  entity_signals: EntitySignalRow;

  // Import/Export
  import_jobs: ImportJobRow;
  import_mapping_templates: ImportMappingTemplateRow;

  // Offline Payments
  organization_payment_methods: OrgPaymentMethodRow;
  offline_payment_reports: OfflinePaymentReportRow;

  // Recurring Donations
  recurring_donation_subscriptions: RecurringDonationSubscriptionRow;
  dunning_events: DunningEventRow;

  // Forms
  forms: FormRow;
  form_submissions: FormSubmissionRow;

  // Tax Receipts
  receipt_settings: ReceiptSettingsRow;
  tax_receipt_log: TaxReceiptLogRow;

  // Pledges
  pledges: PledgeRow;
  pledge_installments: PledgeInstallmentRow;

  // Matching Gifts
  matching_gift_companies: MatchingGiftCompanyRow;
  matching_gift_requests: MatchingGiftRequestRow;

  // Saved Views
  saved_views: SavedViewRow;

  // Uploads
  uploads: UploadRow;

  // Proactive Alerts
  donix_alerts: DonixAlertRow;

  // Predictive Scoring
  donor_scores: DonorScoreRow;
  campaign_predictions: CampaignPredictionRow;

  // Fundraising Goals
  fundraising_goals: FundraisingGoalRow;
  goal_snapshots: GoalSnapshotRow;

  // Tour System
  tour_progress: TourProgressRow;
  tour_events: TourEventRow;
  setup_checklist: SetupChecklistRow;

  // Active Sessions
  active_sessions: ActiveSessionRow;

  // SSO
  sso_configurations: SsoConfigurationRow;
  sso_sessions: SsoSessionRow;

  // Knowledge Base
  knowledgeBaseCategories: KBCategoryRow;
  knowledgeBaseArticles: KBArticleRow;

  // Support Extended
  supportAttachments: SupportAttachmentRow;
  supportTags: SupportTagRow;
  supportTicketTags: SupportTicketTagRow;
  supportAuditLog: SupportAuditLogRow;
  supportSatisfactionSurveys: SupportSatisfactionSurveyRow;
  supportCannedResponses: SupportCannedResponseRow;

  // Dead Letter Queue
  dead_letter_events: DeadLetterEventRow;
}

export interface NotificationRow {
  id: string;
  organization_id: string;
  user_id: string | null;
  actor_id: string | null;
  type: string;
  category: string;
  title: string;
  message: string;
  data: Record<string, unknown> | null;
  action_url: string | null;
  read: boolean;
  expires_at: Date | null;
  created_at: Date;
}

export interface NotificationPreferenceRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  category: string;
  in_app: Generated<boolean>;
  email: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SupportTicketRow {
  id: string;
  organization_id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  priority: string;
  status: string;
  assigned_to: string | null;
  created_at: Date;
  updated_at: Date;
  resolved_at: Date | null;
  first_response_at: Date | null;
  escalation_level: Generated<number>;
  escalated_at: Date | null;
}

export interface SupportSlaPolicyRow {
  id: string;
  name: string;
  priority: string;
  first_response_minutes: number;
  resolution_minutes: number;
  business_hours_only: Generated<boolean>;
  created_at: Generated<Date>;
}

export interface SupportAgentRow {
  id: Generated<string>;
  user_id: string;
  role: string;
  is_available: Generated<boolean>;
  max_concurrent_chats: Generated<number>;
  specialties: Generated<string[]>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SupportTicketMessageRow {
  id: string;
  ticket_id: string;
  user_id: string;
  is_admin_reply: boolean;
  is_internal: Generated<boolean>;
  message: string;
  created_at: Date;
}

export interface SupportChatSessionRow {
  id: string;
  organization_id: string;
  user_id: string;
  status: string;
  started_at: Date;
  ended_at: Date | null;
}

export interface SupportChatMessageRow {
  id: string;
  session_id: string;
  user_id: string;
  is_admin_message: boolean;
  message: string;
  created_at: Date;
}

export interface SupportAttachmentRow {
  id: string;
  entity_type: string;
  entity_id: string;
  file_name: string;
  storage_key: string;
  file_url: string;
  file_size: number;
  mime_type: string;
  uploaded_by: string;
  created_at: Generated<Date>;
}

export interface SupportTagRow {
  id: string;
  name: string;
  color: Generated<string>;
  created_at: Generated<Date>;
}

export interface SupportTicketTagRow {
  ticket_id: string;
  tag_id: string;
}

export interface SupportAuditLogRow {
  id: string;
  ticket_id: string | null;
  admin_user_id: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  created_at: Generated<Date>;
}

export interface SupportSatisfactionSurveyRow {
  id: string;
  ticket_id: string;
  user_id: string;
  rating: number;
  comment: string | null;
  created_at: Generated<Date>;
}

export interface SupportCannedResponseRow {
  id: string;
  title: string;
  content: string;
  category: string | null;
  shortcut_code: string | null;
  created_by: string;
  is_shared: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface EventRow {
  id: string;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  type: string | null;
  status: string;
  venue_name: string | null;
  venue_address: string | null;
  is_virtual: boolean;
  virtual_url: string | null;
  start_date: Date;
  end_date: Date | null;
  capacity: number | null;
  cover_image_url: string | null;
  registration_required: boolean;
  registration_deadline: Date | null;
  campaign_id: string | null;
  branding_overrides: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface EventTicketRow {
  id: string;
  event_id: string;
  name: string;
  description: string | null;
  price: number;
  capacity: number | null;
  sold_count: number;
  is_active: boolean;
  sort_order: number;
  registration_date: Date | null;
  created_at: Date;
  updated_at: Date;
  created_by: string | null;
  updated_by: string | null;
}

export interface EventAttendeeRow {
  id: string;
  event_id: string;
  contact_id: string | null;
  ticket_id: string | null;
  first_name: string;
  last_name: string;
  email: string;
  phone: string | null;
  status: string;
  registration_date: Date;
  check_in_date: Date | null;
  notes: string | null;
  created_at: Date;
  updated_at: Date;
  created_by: string | null;
  updated_by: string | null;
}

export interface EventInvitationRow {
  id: string;
  event_id: string;
  organization_id: string;
  contact_id: string | null;
  email: string;
  first_name: string | null;
  last_name: string | null;
  status: string;
  rsvp_token: string;
  custom_message: string | null;
  ticket_id: string | null;
  sent_at: Date | null;
  opened_at: Date | null;
  responded_at: Date | null;
  response_note: string | null;
  created_at: Date;
  updated_at: Date;
  created_by: string | null;
}

export interface FeatureFlag {
  id: string;
  flag_name: string;
  key: string | null;
  name: string | null;
  description: string | null;
  enabled: boolean;
  enabled_globally: boolean;
  organization_id: string | null;
  rollout_percentage: number;
  metadata: Record<string, any>;
  created_at: Date;
  updated_at: Date;
}

export interface OrgFeatureFlagRow {
  organization_id: string;
  flag_key: string;
  enabled: boolean;
  overridden_by: string | null;
  overridden_at: Date;
}

export interface AuditLog {
  id: string;
  organization_id: string;
  user_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string | null;
  changes: Record<string, any> | null;
  ip_address: string | null;
  user_agent: string | null;
  request_id: string | null;
  metadata: Record<string, any>;
  created_at: Date;
}

export interface IdempotencyKey {
  id: string;
  idempotency_key: string;
  organization_id: string;
  user_id: string | null;
  request_method: string;
  request_path: string;
  request_body: Record<string, any> | null;
  status_code: number;
  response_body: Record<string, any> | null;
  request_id: string | null;
  processed_at: Date;
  created_at: Date;
  expires_at: Date;
}

export interface Session {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: Date;
  ip_address: string | null;
  user_agent: string | null;
  created_at: Date;
  last_activity_at: Date;
}

export interface ApiKeyRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  key_prefix: string;
  key_hash: string;
  scopes: string[];
  last_used_at: Generated<Date | null>;
  expires_at: Date | null;
  created_by: string | null;
  created_at: Generated<Date>;
  revoked_at: Generated<Date | null>;
}

export interface Webhook {
  id: string;
  organization_id: string;
  name: string;
  url: string;
  events: string[];
  secret: string | null;
  is_active: boolean;
  retry_count: number;
  timeout_ms: number;
  created_at: Date;
  updated_at: Date;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event_type: string;
  payload: Record<string, any>;
  response_status: number | null;
  response_body: string | null;
  error_message: string | null;
  attempt_count: number;
  delivered_at: Date | null;
  created_at: Date;
}

export interface StripeAccountRow {
  id: Generated<string>;
  organization_id: string;
  stripe_account_id: string;
  access_mode: Generated<string>;
  charges_enabled: Generated<boolean>;
  payouts_enabled: Generated<boolean>;
  onboarding_complete: Generated<boolean>;
  details_submitted: Generated<boolean>;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface PaymentRecordRow {
  id: Generated<string>;
  organization_id: string;
  reference_type: string;
  reference_id: string | null;
  stripe_payment_intent_id: string | null;
  stripe_charge_id: string | null;
  stripe_customer_id: string | null;
  stripe_account_id: string | null;
  amount_cents: number;
  currency: Generated<string>;
  platform_fee_cents: number | null;
  status: Generated<string>;
  failure_code: string | null;
  failure_message: string | null;
  refunded_at: Date | null;
  refund_amount_cents: number | null;
  stripe_refund_id: string | null;
  payment_method_type: Generated<string>;
  offline_report_id: string | null;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface StripeWebhookEventRow {
  id: Generated<string>;
  stripe_event_id: string;
  event_type: string;
  livemode: Generated<boolean>;
  processed_at: Generated<Date>;
  payload: Record<string, any>;
}

export interface SavedPaymentMethodRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  stripe_customer_id: string;
  stripe_payment_method_id: string;
  stripe_account_id: string;
  type: Generated<string>;
  brand: string | null;
  last4: string | null;
  exp_month: number | null;
  exp_year: number | null;
  is_default: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SubscriptionRow {
  id: Generated<string>;
  organization_id: string;
  stripe_subscription_id: string | null;
  stripe_customer_id: string;
  plan: Generated<string>;
  status: Generated<string>;
  current_period_start: Date | null;
  current_period_end: Date | null;
  trial_ends_at: Date | null;
  cancel_at_period_end: Generated<boolean>;
  canceled_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

// ── Reporting Engine Row Types ────────────────────────────────────────────────

export interface ReportDefinitionRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  description: string | null;
  report_type: string;
  parameters: Record<string, any>;
  is_template: Generated<boolean>;
  is_public: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
}

export interface ReportRunRow {
  id: Generated<string>;
  organization_id: string;
  definition_id: string | null;
  report_type: string;
  parameters: Record<string, any>;
  status: Generated<string>;
  result_rows: number | null;
  result_summary: Record<string, any> | null;
  error_message: string | null;
  started_at: Date | null;
  completed_at: Date | null;
  duration_ms: number | null;
  triggered_by: Generated<string>;
  created_at: Generated<Date>;
  created_by: string | null;
}

export interface ReportExportRow {
  id: Generated<string>;
  run_id: string;
  organization_id: string;
  format: string;
  file_key: string;
  file_size_bytes: number | null;
  expires_at: Generated<Date>;
  download_count: Generated<number>;
  created_at: Generated<Date>;
}

export interface ReportScheduleRow {
  id: Generated<string>;
  organization_id: string;
  definition_id: string;
  name: string;
  cron_expression: string;
  timezone: Generated<string>;
  formats: string[];
  recipient_emails: string[];
  is_active: Generated<boolean>;
  last_run_at: Date | null;
  next_run_at: Date | null;
  last_run_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  created_by: string | null;
}

// ── Platform Administration Row Types ─────────────────────────────────────────

export interface PlatformAdminRow {
  id: Generated<string>;
  userId: string;
  grantedAt: Generated<Date>;
  grantedBy: string | null;
  notes: string | null;
}

export interface AdminAuditLogRow {
  id: Generated<string>;
  adminUserId: string;
  action: string;
  targetType: string;
  targetId: string | null;
  details: Generated<Record<string, unknown>>;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: Generated<Date>;
}

// ── Materialized View Row Types ───────────────────────────────────────────────

export interface MvDonorYtdRow {
  organization_id: string;
  contact_id: string;
  first_name: string;
  last_name: string;
  email: string;
  donor_status: string | null;
  fiscal_year: number;
  gift_count: number;
  total_given: number;
  min_gift: number;
  max_gift: number;
  avg_gift: number;
  first_gift_date: Date;
  last_gift_date: Date;
  recurring_gift_count: number;
}

export interface MvLybuntRow {
  organization_id: string;
  contact_id: string;
  first_name: string;
  last_name: string;
  email: string;
  donor_status: string | null;
  last_year_total: number;
  last_year_gifts: number;
  last_gift_date: Date;
  lybunt_year: number;
}

export interface MvSybuntRow {
  organization_id: string;
  contact_id: string;
  first_name: string;
  last_name: string;
  email: string;
  donor_status: string | null;
  lifetime_total: number;
  lifetime_gifts: number;
  last_gift_date: Date | null;
  years_lapsed: number | null;
}

export interface MvCampaignRoiRow {
  organization_id: string;
  campaign_id: string;
  campaign_name: string;
  campaign_type: string | null;
  goal_amount: number | null;
  start_date: Date | null;
  end_date: Date | null;
  status: string;
  total_gifts: number;
  unique_donors: number;
  total_raised: number;
  avg_gift: number;
  largest_gift: number;
  goal_pct: number | null;
  event_attendees: number;
  platform_fees_usd: number;
}

export interface MvDonorRetentionRow {
  organization_id: string;
  cohort_year: number;
  cohort_size: number;
  retained_donors: number;
  retention_rate_pct: number;
  lapsed_donors: number;
}

export interface MvGivingFrequencyRow {
  organization_id: string;
  contact_id: string;
  years_active: number;
  total_gifts_ever: number;
  lifetime_value: number;
  most_recent_gift: Date;
  days_since_last_gift: number;
  donor_segment: string;
  giving_level: string;
}

export interface ContactInteractionRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  type: string;
  subject: string;
  description: string | null;
  occurred_at: Generated<Date>;
  follow_up_date: Date | null;
  follow_up_note: string | null;
  metadata: Generated<Record<string, any>>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface AppUpdateRow {
  id: Generated<string>;
  version: string;
  title: string;
  content: string;
  type: string;
  status: string;
  published_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  created_by: string | null;
}

export interface SegmentRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  description: string | null;
  rules: Record<string, any>;
  is_dynamic: Generated<boolean>;
  contact_count: Generated<number>;
  last_computed_at: Date | null;
  source: Generated<string>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface SegmentMemberRow {
  segment_id: string;
  contact_id: string;
  added_at: Generated<Date>;
}

export interface SegmentTemplateRow {
  id: Generated<string>;
  organization_id: string | null;
  name: string;
  description: string | null;
  category: Generated<string>;
  icon: string | null;
  rules: Record<string, any>;
  is_global: Generated<boolean>;
  usage_count: Generated<number>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface TaskRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string | null;
  assigned_to: string | null;
  created_by: string | null;
  title: string;
  description: string | null;
  status: Generated<string>;
  priority: Generated<string>;
  due_date: Date | null;
  completed_at: Date | null;
  source: Generated<string>;
  source_ref: string | null;
  tags: Generated<string[]>;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface WorkflowRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  description: string | null;
  status: Generated<string>;
  trigger_type: string;
  trigger_config: Generated<Record<string, any>>;
  steps: Generated<any[]>;
  template_id: string | null;
  approval_required: Generated<boolean>;
  is_template: Generated<boolean>;
  category: string | null;
  success_metric: string | null;
  run_count: Generated<number>;
  success_count: Generated<number>;
  last_run_at: Date | null;
  max_runs_per_day: number | null;
  max_concurrent_runs: number | null;
  max_steps: number | null;
  step_timeout_seconds: Generated<number | null>;
  retry_policy: Generated<Record<string, any>>;
  on_failure_steps: any[] | null;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface WorkflowRunRow {
  id: Generated<string>;
  workflow_id: string;
  organization_id: string | null;
  contact_id: string | null;
  contact_ids: Generated<string[]>;
  triggered_by: string | null;
  status: Generated<string>;
  current_step: Generated<number>;
  step_results: Generated<any[]>;
  started_at: Generated<Date>;
  completed_at: Date | null;
  next_step_at: Date | null;
  error_message: string | null;
  canceled_at: Date | null;
  canceled_by: string | null;
  snapshot_steps: any[] | null;
  snapshot_config: Record<string, any> | null;
  retry_count: Generated<number>;
  last_heartbeat_at: Date | null;
  batch_id: string | null;
  parallel_state: Record<string, any> | null;
  error_history: Generated<any[]>;
  parent_run_id: string | null;
  created_at: Generated<Date>;
}

export interface EmailCampaignRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  subject: string;
  from_name: string | null;
  preview_text: string | null;
  html_content: string;
  text_content: string | null;
  status: Generated<string>;
  segment_id: string | null;
  template_id: string | null;
  recipient_count: Generated<number>;
  sent_count: Generated<number>;
  open_count: Generated<number>;
  click_count: Generated<number>;
  bounce_count: Generated<number>;
  unsubscribe_count: Generated<number>;
  failed_count: Generated<number>;
  complaint_count: Generated<number>;
  delivered_count: Generated<number>;
  is_ab_test: Generated<boolean>;
  ab_test_winner_criteria: Generated<string>;
  ab_test_duration_hours: Generated<number>;
  ab_winner_selected_at: Date | null;
  schedule_timezone: Generated<string>;
  cloned_from: string | null;
  scheduled_at: Date | null;
  sent_at: Date | null;
  deleted_at: Date | null;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface EmailCampaignSendRow {
  id: Generated<string>;
  campaign_id: string;
  contact_id: string;
  email: string;
  status: Generated<string>;
  variant_id: string | null;
  is_test: Generated<boolean>;
  opened_at: Date | null;
  clicked_at: Date | null;
  bounced_at: Date | null;
  delivered_at: Date | null;
  sendgrid_message_id: string | null;
  error_message: string | null;
  created_at: Generated<Date>;
}

export interface CommunicationPreferenceRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  email_opted_out: Generated<boolean>;
  opted_out_at: Date | null;
}

export interface EmailTemplateRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  description: string | null;
  category: Generated<string>;
  subject: string | null;
  html_content: string;
  text_content: string | null;
  preview_image: string | null;
  is_global: Generated<boolean>;
  usage_count: Generated<number>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface EmailCampaignVariantRow {
  id: Generated<string>;
  campaign_id: string;
  variant_label: Generated<string>;
  subject: string;
  html_content: string;
  text_content: string | null;
  preview_text: string | null;
  split_percent: Generated<number>;
  is_winner: Generated<boolean>;
  sent_count: Generated<number>;
  open_count: Generated<number>;
  click_count: Generated<number>;
  bounce_count: Generated<number>;
  created_at: Generated<Date>;
}

export interface EmailSuppressionListRow {
  id: Generated<string>;
  organization_id: string;
  email: string;
  reason: string;
  bounce_count: Generated<number>;
  source: string | null;
  suppressed_at: Generated<Date>;
  expires_at: Date | null;
}

export interface AiInsightRow {
  id: Generated<string>;
  organization_id: string;
  type: string;
  title: string;
  summary: string;
  details: Generated<Record<string, any>>;
  severity: Generated<string>;
  entity_type: string | null;
  entity_id: string | null;
  is_read: Generated<boolean>;
  is_dismissed: Generated<boolean>;
  action_taken: Generated<boolean>;
  expires_at: Date | null;
  created_at: Generated<Date>;
}

export interface EntityRelationshipRow {
  id: Generated<string>;
  organization_id: string;
  source_type: string;
  source_id: string;
  target_type: string;
  target_id: string;
  relationship_type: string;
  strength: Generated<number>;
  properties: Generated<Record<string, any>>;
  started_at: Generated<Date>;
  ended_at: Date | null;
  last_activity_at: Generated<Date>;
  created_at: Generated<Date>;
}

export interface EntitySignalRow {
  id: Generated<string>;
  organization_id: string;
  entity_type: string;
  entity_id: string;
  signal_name: string;
  signal_value: number;
  signal_metadata: Generated<Record<string, any>>;
  computed_at: Generated<Date>;
  expires_at: Date | null;
}

export interface ImportJobRow {
  id: Generated<string>;
  organization_id: string;
  entity_type: string;
  status: Generated<string>;
  file_name: string;
  total_rows: Generated<number>;
  valid_rows: Generated<number>;
  invalid_rows: Generated<number>;
  imported_rows: Generated<number>;
  skipped_rows: Generated<number>;
  updated_rows: Generated<number>;
  error_rows: Generated<number>;
  column_mapping: Generated<Record<string, any>>;
  duplicate_strategy: Generated<string>;
  validation_errors: Generated<any[]>;
  imported_record_ids: Generated<any[]>;
  progress: Generated<number>;
  processed_rows: Generated<number>;
  started_at: Date | null;
  completed_at: Date | null;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface ImportMappingTemplateRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  entity_type: string;
  column_mapping: Record<string, any>;
  source_platform: string | null;
  is_default: Generated<boolean>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface DashboardLayoutRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  name: Generated<string>;
  widgets: Record<string, any>;
  global_filters: Generated<Record<string, any>>;
  is_default: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface OrgPaymentMethodRow {
  id: Generated<string>;
  organization_id: string;
  method: string;
  enabled: Generated<boolean>;
  display_name: string | null;
  instructions: string | null;
  account_identifier: string | null;
  check_payable_to: string | null;
  check_mail_address: string | null;
  sort_order: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface OfflinePaymentReportRow {
  id: Generated<string>;
  organization_id: string;
  campaign_id: string | null;
  donor_name: string;
  donor_email: string | null;
  donor_phone: string | null;
  payment_method: string;
  amount_cents: number;
  transaction_ref: string | null;
  paid_at: Generated<Date>;
  notes: string | null;
  review_status: Generated<string>;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  review_notes: string | null;
  donation_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

// ── Recurring Donations Row Types ─────────────────────────────────────────────

export interface RecurringDonationSubscriptionRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string | null;
  campaign_id: string | null;
  stripe_subscription_id: string;
  stripe_customer_id: string;
  stripe_account_id: string;
  stripe_price_id: string | null;
  amount_cents: number;
  currency: Generated<string>;
  frequency: string;
  status: Generated<string>;
  current_period_start: Date | null;
  current_period_end: Date | null;
  next_billing_date: Date | null;
  retry_count: Generated<number>;
  last_failure_at: Date | null;
  last_failure_code: string | null;
  last_failure_message: string | null;
  dunning_stage: string | null;
  dunning_started_at: Date | null;
  paused_at: Date | null;
  resume_at: Date | null;
  cancel_at_period_end: Generated<boolean>;
  canceled_at: Date | null;
  cancellation_reason: string | null;
  donor_email: string | null;
  donor_name: string | null;
  portal_token_hash: string | null;
  portal_token_expires_at: Date | null;
  total_collected_cents: Generated<number>;
  total_payments: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface DunningEventRow {
  id: Generated<string>;
  recurring_subscription_id: string;
  organization_id: string;
  event_type: string;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
}

// ── Forms Row Types ──────────────────────────────────────────────────────────

export interface FormRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  slug: string;
  description: string | null;
  status: Generated<string>;
  fields: Record<string, any>;
  settings: Generated<Record<string, any>>;
  branding: Generated<Record<string, any>>;
  campaign_id: string | null;
  view_count: Generated<number>;
  submission_count: Generated<number>;
  created_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface FormSubmissionRow {
  id: Generated<string>;
  form_id: string;
  organization_id: string;
  contact_id: string | null;
  donation_id: string | null;
  data: Record<string, any>;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
}

// ── Tax Receipts Row Types ───────────────────────────────────────────────────

export interface ReceiptSettingsRow {
  id: Generated<string>;
  organization_id: string;
  receipt_prefix: Generated<string>;
  next_sequence: Generated<number>;
  org_legal_name: string | null;
  org_ein: string | null;
  org_address: string | null;
  signature_name: string | null;
  signature_title: string | null;
  footer_text: string | null;
  logo_url: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface TaxReceiptLogRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  donation_id: string | null;
  receipt_number: string;
  receipt_type: string;
  fiscal_year: number | null;
  amount: number;
  sent_at: Date | null;
  sent_to: string | null;
  batch_id: string | null;
  created_at: Generated<Date>;
}

// ── Pledges Row Types ────────────────────────────────────────────────────────

export interface PledgeRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  campaign_id: string | null;
  total_amount: number;
  paid_amount: Generated<number>;
  currency: Generated<string>;
  status: Generated<string>;
  schedule: string;
  start_date: string;
  end_date: string | null;
  notes: string | null;
  reminder_days_before: Generated<number>;
  portal_token_hash: string | null;
  portal_token_expires_at: Date | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface PledgeInstallmentRow {
  id: Generated<string>;
  pledge_id: string;
  organization_id: string;
  amount: number;
  due_date: string;
  status: Generated<string>;
  paid_amount: Generated<number>;
  paid_date: string | null;
  donation_id: string | null;
  reminder_sent: Generated<boolean>;
  reminder_sent_at: Date | null;
  notes: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

// ── Matching Gifts Row Types ─────────────────────────────────────────────────

export interface MatchingGiftCompanyRow {
  id: Generated<string>;
  name: string;
  domain: string | null;
  match_ratio: Generated<number>;
  min_amount: Generated<number>;
  max_amount: number | null;
  annual_max: number | null;
  eligibility_notes: string | null;
  submission_url: string | null;
  verification_required: Generated<boolean>;
  is_active: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SavedViewRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  module: string;
  name: string;
  description: string | null;
  state: ColumnType<Record<string, unknown>, string, string>;
  is_default: Generated<boolean>;
  is_shared: Generated<boolean>;
  icon: string | null;
  color: string | null;
  sort_order: Generated<number>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface MatchingGiftRequestRow {
  id: Generated<string>;
  organization_id: string;
  donation_id: string;
  contact_id: string;
  company_id: string;
  company_name: string;
  donor_email: string | null;
  status: Generated<string>;
  estimated_amount: number;
  received_amount: number | null;
  matched_donation_id: string | null;
  submitted_at: Date | null;
  approved_at: Date | null;
  received_at: Date | null;
  denied_at: Date | null;
  denied_reason: string | null;
  notes: string | null;
  created_by: string | null;
  updated_by: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface UploadRow {
  id: Generated<string>;
  organization_id: string;
  uploaded_by: string;
  original_filename: string;
  storage_key: string;
  thumbnail_key: string | null;
  mime_type: string;
  file_size: number;
  width: number | null;
  height: number | null;
  purpose: string | null;
  entity_id: string | null;
  created_at: Generated<Date>;
  deleted_at: Date | null;
}

export interface DonixAlertRow {
  id: Generated<string>;
  organization_id: string;
  alert_type: string;
  severity: string;
  title: string;
  description: string;
  entity_type: string | null;
  entity_id: string | null;
  suggested_action: Record<string, any> | null;
  is_read: Generated<boolean>;
  is_dismissed: Generated<boolean>;
  created_at: Generated<Date>;
  expires_at: Date | null;
}

export interface DonorScoreRow {
  id: Generated<string>;
  organization_id: string;
  contact_id: string;
  churn_risk: number;
  giving_capacity: number;
  upgrade_likelihood: number;
  optimal_contact_day: number | null;
  optimal_contact_hour: number | null;
  score_factors: Record<string, any>;
  computed_at: Generated<Date>;
}

export interface CampaignPredictionRow {
  id: Generated<string>;
  organization_id: string;
  campaign_id: string;
  predicted_total: number;
  success_probability: number;
  pace_score: number;
  risk_factors: any[];
  computed_at: Generated<Date>;
}

// ── Fundraising Goals Row Types ───────────────────────────────────────────────

export interface FundraisingGoalRow {
  id: Generated<string>;
  organization_id: string;
  name: string;
  goal_type: string;
  metric: string;
  target_value: number;
  current_value: Generated<number>;
  start_date: string;
  end_date: string;
  campaign_id: string | null;
  milestones: Generated<any[]>;
  status: Generated<string>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface GoalSnapshotRow {
  id: Generated<string>;
  goal_id: string;
  organization_id: string;
  current_value: number;
  pace_score: Generated<number>;
  projected_value: Generated<number>;
  ai_commentary: string | null;
  snapshot_date: string;
  created_at: Generated<Date>;
}

// ── Tour System Row Types ─────────────────────────────────────────────────────

export interface TourProgressRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  track: Generated<string>;
  current_step: Generated<number>;
  completed_steps: Generated<any>;
  skipped_steps: Generated<any>;
  status: Generated<string>;
  ai_plan: any | null;
  device: string | null;
  completed_at: Date | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface TourEventRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  track: string;
  step_index: number | null;
  step_id: string | null;
  event_type: string;
  metadata: Generated<Record<string, any>>;
  device: string | null;
  created_at: Generated<Date>;
}

export interface SetupChecklistRow {
  id: Generated<string>;
  organization_id: string;
  item_key: string;
  completed: Generated<boolean>;
  completed_by: string | null;
  completed_at: Date | null;
  metadata: Generated<Record<string, any>>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface ActiveSessionRow {
  id: Generated<string>;
  user_id: string;
  organization_id: string;
  device_type: string | null;
  browser: string | null;
  os: string | null;
  ip_address: string | null;
  country: string | null;
  city: string | null;
  last_active_at: Generated<Date>;
  created_at: Generated<Date>;
  expires_at: Generated<Date>;
}

// ── SSO Row Types ─────────────────────────────────────────────────────────────

export interface SsoConfigurationRow {
  id: Generated<string>;
  organization_id: string;
  provider: string;
  provider_type: string;
  display_name: string | null;
  client_id: string;
  client_secret: string;
  client_secret_encrypted: string | null;
  issuer_url: string;
  authorization_url: string | null;
  token_url: string | null;
  userinfo_url: string | null;
  redirect_uri: string;
  scopes: string;
  metadata_url: string | null;
  entity_id: string | null;
  acs_url: string | null;
  certificate: string | null;
  auto_provision: Generated<boolean>;
  allow_jit_provisioning: Generated<boolean>;
  default_role: Generated<string>;
  enabled: Generated<boolean>;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

export interface SsoSessionRow {
  id: Generated<string>;
  user_id: string;
  sso_configuration_id: string;
  session_index: string | null;
  name_id: string | null;
  attributes: Generated<Record<string, any>>;
  created_at: Generated<Date>;
  expires_at: Generated<Date>;
}

// ── Knowledge Base Row Types ──────────────────────────────────────────────────

export interface KBCategoryRow {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  icon: string | null;
  sort_order: number;
  created_at: Date;
}

export interface KBArticleRow {
  id: string;
  category_id: string | null;
  title: string;
  slug: string;
  content: string;
  excerpt: string | null;
  author_id: string | null;
  status: string;
  tags: string[];
  view_count: number;
  helpful_count: number;
  not_helpful_count: number;
  created_at: Date;
  updated_at: Date;
  published_at: Date | null;
}

export interface DeadLetterEventRow {
  id: Generated<string>;
  event_type: string;
  payload: Record<string, any>;
  error_message: string;
  error_stack: string | null;
  attempts: Generated<number>;
  max_attempts: Generated<number>;
  status: Generated<string>;
  next_retry_at: Date | null;
  organization_id: string | null;
  created_at: Generated<Date>;
  updated_at: Generated<Date>;
}

// Initialize Kysely with connection pool
export const db = new Kysely<Database>({
  dialect: new PostgresDialect({
    pool,
  }),
  plugins: [
    // Converts snake_case to camelCase automatically
    new CamelCasePlugin(),
  ],
  log(event) {
    if (event.level === 'query' && process.env.NODE_ENV !== 'production') {
      logger.debug(
        {
          sql: event.query.sql,
          duration: `${event.queryDurationMillis.toFixed(2)}ms`,
        },
        'Kysely query'
      );
    }
    if (event.level === 'error') {
      logger.error({ error: event.error }, 'Kysely error');
    }
  },
});

// Type-safe query helpers
export type TableName = keyof Database;
export type RowType<T extends TableName> = Database[T];

// Transaction helper with Kysely
export async function withTransaction<T>(
  callback: (trx: Kysely<Database>) => Promise<T>
): Promise<T> {
  return await db.transaction().execute(callback);
}

// Soft delete helper
export async function softDelete<T extends TableName>(table: T, id: string, userId?: string) {
  return await (db.updateTable(table) as any)
    .set({
      deleted_at: new Date(),
      updated_by: userId,
    })
    .where('id', '=', id)
    .where('deleted_at', 'is', null)
    .executeTakeFirst();
}

// Restore soft-deleted record
export async function restore<T extends TableName>(table: T, id: string, userId?: string) {
  return await (db.updateTable(table) as any)
    .set({
      deleted_at: null,
      updated_by: userId,
    })
    .where('id', '=', id)
    .where('deleted_at', 'is not', null)
    .executeTakeFirst();
}

// Query builder that excludes soft-deleted records by default
export function activeRecords<T extends TableName>(table: T) {
  return (db.selectFrom(table) as any).where('deleted_at', 'is', null);
}
