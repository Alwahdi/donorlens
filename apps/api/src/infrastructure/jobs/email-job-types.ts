// Discriminated union of all email job payloads

export interface WelcomeEmailPayload {
  to: string;
  name: string;
  loginUrl: string;
  organizationName?: string;
}

export interface PasswordChangedEmailPayload {
  to: string;
  name: string;
}

export interface DonationReceiptPayload {
  to: string;
  donorName: string;
  amount: string;
  date: string;
  receiptNumber: string;
  organizationName: string;
  isRecurring?: boolean;
  recurringFrequency?: string;
  taxEin?: string;
  unsubscribeUrl?: string;
}

export interface PaymentFailedEmailPayload {
  to: string;
  donorName: string;
  amount: string;
  organizationName: string;
  failureReason?: string;
  unsubscribeUrl?: string;
}

export interface RecurringDonationFailedEmailPayload {
  to: string;
  donorName: string;
  amount: string;
  organizationName: string;
  updatePaymentUrl: string;
  unsubscribeUrl?: string;
}

export interface RecurringDonationCanceledEmailPayload {
  to: string;
  donorName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export interface RecurringDonationSetupEmailPayload {
  to: string;
  donorName: string;
  amount: string;
  frequency: string;
  organizationName: string;
  setupUrl: string;
  unsubscribeUrl?: string;
}

export interface RefundIssuedEmailPayload {
  to: string;
  donorName: string;
  amount: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export interface EventRegistrationEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  unsubscribeUrl?: string;
}

export interface EventAttendeeCanceledEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  unsubscribeUrl?: string;
}

export interface EventReminderEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  unsubscribeUrl?: string;
}

export interface EventUpdatedEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  changes: string;
  startDate: string;
  venue: string;
  unsubscribeUrl?: string;
}

export interface EventCanceledEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export interface MemberInvitedEmailPayload {
  to: string;
  inviterName: string;
  organizationName: string;
  role: string;
  inviteUrl: string;
}

export interface MemberRoleChangedEmailPayload {
  to: string;
  memberName: string;
  organizationName: string;
  oldRole: string;
  newRole: string;
}

export interface MemberRemovedEmailPayload {
  to: string;
  memberName: string;
  organizationName: string;
}

export interface VerificationApprovedEmailPayload {
  to: string;
  organizationName: string;
  dashboardUrl: string;
}

export interface VerificationRejectedEmailPayload {
  to: string;
  organizationName: string;
  reason: string;
  resubmitUrl: string;
}

export interface VerificationInfoRequestedEmailPayload {
  to: string;
  organizationName: string;
  notes: string;
  onboardingUrl: string;
}

export interface VerificationSubmittedAdminEmailPayload {
  to: string;
  organizationName: string;
  organizationId: string;
  reviewUrl: string;
}

export interface SubscriptionPaymentFailedEmailPayload {
  to: string;
  organizationName: string;
  plan: string;
  updatePaymentUrl: string;
}

export interface SubscriptionCreatedEmailPayload {
  to: string;
  organizationName: string;
  plan: string;
}

export interface SubscriptionCanceledEmailPayload {
  to: string;
  organizationName: string;
  plan: string;
  activeUntil: string;
}

export interface StripeConnectActivatedEmailPayload {
  to: string;
  organizationName: string;
}

export interface CampaignGoalReachedEmailPayload {
  to: string;
  organizationName: string;
  campaignName: string;
  goalAmount: string;
  raisedAmount: string;
}

export interface CampaignCompletedEmailPayload {
  to: string;
  organizationName: string;
  campaignName: string;
  totalRaised: string;
  donorCount: number;
}

export interface CampaignNewDonationEmailPayload {
  to: string;
  organizationName: string;
  campaignName: string;
  donorName: string;
  amount: string;
}

export interface WeeklyDigestEmailPayload {
  to: string;
  organizationName: string;
  donationCount: number;
  donationTotal: string;
  newDonorCount: number;
  upcomingEvents: Array<{ name: string; date: string }>;
  periodStart: string;
  periodEnd: string;
}

export interface MonthlyReportEmailPayload {
  to: string;
  organizationName: string;
  donationCount: number;
  donationTotal: string;
  newDonorCount: number;
  topDonors: Array<{ name: string; total: string }>;
  month: string;
  year: string;
  previousMonthTotal: string;
}

export interface DonorMilestoneEmailPayload {
  to: string;
  donorName: string;
  organizationName: string;
  milestoneAmount: string;
  lifetimeTotal: string;
  unsubscribeUrl?: string;
}

export interface PostEventFollowupEmailPayload {
  to: string;
  attendeeName: string;
  eventName: string;
  organizationName: string;
  unsubscribeUrl?: string;
}

export interface YearEndTaxReceiptEmailPayload {
  to: string;
  donorName: string;
  organizationName: string;
  year: string;
  totalGiven: string;
  donations: Array<{ date: string; amount: string; receiptNumber: string }>;
  taxEin?: string;
  unsubscribeUrl?: string;
}

export interface EventInvitationEmailPayload {
  to: string;
  inviteeName: string;
  eventName: string;
  organizationName: string;
  startDate: string;
  startTime?: string;
  venue: string;
  isVirtual: boolean;
  virtualUrl?: string;
  customMessage?: string;
  rsvpUrl: string;
  unsubscribeUrl?: string;
}

export interface NotificationEmailPayload {
  to: string;
  userName: string;
  title: string;
  message: string;
  category: string;
  actionUrl?: string;
  organizationName?: string;
  unsubscribeUrl?: string;
}

export interface NotificationDigestEmailPayload {
  to: string;
  userName: string;
  organizationName: string;
  notifications: Array<{ title: string; message: string; category: string; createdAt: string }>;
  period: 'daily' | 'weekly';
  unsubscribeUrl?: string;
}

export interface PledgeReminderEmailPayload {
  to: string;
  donorName: string;
  amount: string;
  dueDate: string;
  pledgeTotal: string;
  organizationName: string;
  schedule: string;
  unsubscribeUrl?: string;
}

export interface OverdueTasksEmailPayload {
  to: string;
  userName: string;
  taskCount: number;
  tasks: Array<{ title: string; dueDate: string }>;
}

export interface SupportTicketCreatedEmailPayload {
  to: string;
  userName: string;
  ticketId: string;
  ticketTitle: string;
  ticketCategory: string;
  ticketPriority: string;
  organizationName: string;
  ticketUrl: string;
}

export interface SupportTicketReplyEmailPayload {
  to: string;
  userName: string;
  ticketTitle: string;
  replyPreview: string;
  replierName: string;
  isAdminReply: boolean;
  organizationName: string;
  ticketUrl: string;
}

export interface SupportTicketStatusEmailPayload {
  to: string;
  userName: string;
  ticketTitle: string;
  oldStatus: string;
  newStatus: string;
  organizationName: string;
  ticketUrl: string;
}

export type EmailJob =
  | { type: 'welcome'; payload: WelcomeEmailPayload }
  | { type: 'password-changed'; payload: PasswordChangedEmailPayload }
  | { type: 'donation-receipt'; payload: DonationReceiptPayload }
  | { type: 'payment-failed'; payload: PaymentFailedEmailPayload }
  | { type: 'recurring-donation-failed'; payload: RecurringDonationFailedEmailPayload }
  | { type: 'recurring-donation-canceled'; payload: RecurringDonationCanceledEmailPayload }
  | { type: 'recurring-donation-setup'; payload: RecurringDonationSetupEmailPayload }
  | { type: 'refund-issued'; payload: RefundIssuedEmailPayload }
  | { type: 'event-registration'; payload: EventRegistrationEmailPayload }
  | { type: 'event-attendee-canceled'; payload: EventAttendeeCanceledEmailPayload }
  | { type: 'event-reminder'; payload: EventReminderEmailPayload }
  | { type: 'event-updated'; payload: EventUpdatedEmailPayload }
  | { type: 'event-canceled'; payload: EventCanceledEmailPayload }
  | { type: 'member-invited'; payload: MemberInvitedEmailPayload }
  | { type: 'member-role-changed'; payload: MemberRoleChangedEmailPayload }
  | { type: 'member-removed'; payload: MemberRemovedEmailPayload }
  | { type: 'verification-approved'; payload: VerificationApprovedEmailPayload }
  | { type: 'verification-rejected'; payload: VerificationRejectedEmailPayload }
  | { type: 'verification-info-requested'; payload: VerificationInfoRequestedEmailPayload }
  | { type: 'verification-submitted-admin'; payload: VerificationSubmittedAdminEmailPayload }
  | { type: 'subscription-payment-failed'; payload: SubscriptionPaymentFailedEmailPayload }
  | { type: 'subscription-created'; payload: SubscriptionCreatedEmailPayload }
  | { type: 'subscription-canceled'; payload: SubscriptionCanceledEmailPayload }
  | { type: 'stripe-connect-activated'; payload: StripeConnectActivatedEmailPayload }
  | { type: 'campaign-goal-reached'; payload: CampaignGoalReachedEmailPayload }
  | { type: 'campaign-completed'; payload: CampaignCompletedEmailPayload }
  | { type: 'campaign-new-donation'; payload: CampaignNewDonationEmailPayload }
  | { type: 'weekly-digest'; payload: WeeklyDigestEmailPayload }
  | { type: 'monthly-report'; payload: MonthlyReportEmailPayload }
  | { type: 'donor-milestone'; payload: DonorMilestoneEmailPayload }
  | { type: 'post-event-followup'; payload: PostEventFollowupEmailPayload }
  | { type: 'year-end-tax-receipt'; payload: YearEndTaxReceiptEmailPayload }
  | { type: 'overdue-tasks'; payload: OverdueTasksEmailPayload }
  | { type: 'pledge-reminder'; payload: PledgeReminderEmailPayload }
  | { type: 'event-invitation'; payload: EventInvitationEmailPayload }
  | { type: 'notification'; payload: NotificationEmailPayload }
  | { type: 'notification-digest'; payload: NotificationDigestEmailPayload }
  | { type: 'support-ticket-created'; payload: SupportTicketCreatedEmailPayload }
  | { type: 'support-ticket-reply'; payload: SupportTicketReplyEmailPayload }
  | { type: 'support-ticket-status'; payload: SupportTicketStatusEmailPayload };
