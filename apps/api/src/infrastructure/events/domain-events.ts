export const DomainEvents = {
  // Contacts
  CONTACT_CREATED: 'contact.created',
  CONTACT_UPDATED: 'contact.updated',
  CONTACT_DELETED: 'contact.deleted',
  CONTACT_MERGED: 'contact.merged',

  // Donations
  DONATION_CREATED: 'donation.created',
  DONATION_COMPLETED: 'donation.completed',
  DONATION_FAILED: 'donation.failed',
  DONATION_REFUNDED: 'donation.refunded',
  DONATION_RECURRING_CANCELED: 'donation.recurring_canceled',
  DONATION_DISPUTED: 'donation.disputed',
  DONATION_DISPUTE_CLOSED: 'donation.dispute_closed',

  // Campaigns
  CAMPAIGN_CREATED: 'campaign.created',
  CAMPAIGN_UPDATED: 'campaign.updated',
  CAMPAIGN_LAUNCHED: 'campaign.launched',
  CAMPAIGN_COMPLETED: 'campaign.completed',
  CAMPAIGN_GOAL_REACHED: 'campaign.goal_reached',

  // Events
  EVENT_CREATED: 'event.created',
  EVENT_UPDATED: 'event.updated',
  EVENT_DELETED: 'event.deleted',
  EVENT_ATTENDEE_REGISTERED: 'event.attendee_registered',
  EVENT_ATTENDEE_CHECKED_IN: 'event.attendee_checked_in',
  EVENT_ATTENDEE_CANCELED: 'event.attendee_canceled',
  EVENT_INVITATION_SENT: 'event.invitation_sent',
  EVENT_INVITATION_RSVP: 'event.invitation_rsvp',

  // Subscriptions / Billing
  SUBSCRIPTION_CREATED: 'subscription.created',
  SUBSCRIPTION_CANCELED: 'subscription.canceled',
  SUBSCRIPTION_PAYMENT_FAILED: 'subscription.payment_failed',

  // Stripe Connect
  STRIPE_CONNECT_ACTIVATED: 'stripe_connect.activated',

  // Members
  MEMBER_INVITED: 'member.invited',
  MEMBER_ROLE_CHANGED: 'member.role_changed',
  MEMBER_REMOVED: 'member.removed',

  // Auth
  USER_REGISTERED: 'user.registered',
  PASSWORD_CHANGED: 'password.changed',

  // Onboarding / Verification
  ONBOARDING_SUBMITTED: 'organization.verification_submitted',
  ONBOARDING_APPROVED: 'organization.verification_approved',
  ONBOARDING_REJECTED: 'organization.verification_rejected',
  ONBOARDING_INFO_REQUESTED: 'organization.verification_info_requested',

  // Tasks
  TASK_CREATED: 'task.created',
  TASK_UPDATED: 'task.updated',
  TASK_COMPLETED: 'task.completed',
  TASK_DELETED: 'task.deleted',
  TASK_OVERDUE: 'task.overdue',

  // Communications
  CAMPAIGN_EMAIL_CREATED: 'email_campaign.created',
  CAMPAIGN_EMAIL_SENT: 'email_campaign.sent',
  CAMPAIGN_EMAIL_FAILED: 'email_campaign.failed',

  // Workflows
  WORKFLOW_CREATED: 'workflow.created',
  WORKFLOW_ACTIVATED: 'workflow.activated',
  WORKFLOW_PAUSED: 'workflow.paused',
  WORKFLOW_RUN_STARTED: 'workflow.run_started',
  WORKFLOW_RUN_COMPLETED: 'workflow.run_completed',
  WORKFLOW_RUN_FAILED: 'workflow.run_failed',

  // Offline Payments
  OFFLINE_PAYMENT_REPORTED: 'offline_payment.reported',
  OFFLINE_PAYMENT_CONFIRMED: 'offline_payment.confirmed',
  OFFLINE_PAYMENT_REJECTED: 'offline_payment.rejected',

  // AI
  AI_INSIGHT_GENERATED: 'ai.insight_generated',
  AI_ACTION_EXECUTED: 'ai.action_executed',
  EMBEDDING_GENERATED: 'embedding.generated',
  SEGMENT_UPDATED: 'segment.updated',

  // Recurring Donations
  RECURRING_DONATION_CREATED: 'recurring_donation.created',
  RECURRING_DONATION_PAUSED: 'recurring_donation.paused',
  RECURRING_DONATION_RESUMED: 'recurring_donation.resumed',
  RECURRING_DONATION_CANCELED: 'recurring_donation.canceled',
  RECURRING_DONATION_PAYMENT_FAILED: 'recurring_donation.payment_failed',
  RECURRING_DONATION_PAYMENT_RETRIED: 'recurring_donation.payment_retried',
  RECURRING_DONATION_DUNNING_ESCALATED: 'recurring_donation.dunning_escalated',

  // Forms
  FORM_CREATED: 'form.created',
  FORM_UPDATED: 'form.updated',
  FORM_PUBLISHED: 'form.published',
  FORM_SUBMITTED: 'form.submitted',

  // Tax Receipts
  TAX_RECEIPT_GENERATED: 'tax_receipt.generated',
  TAX_RECEIPT_SENT: 'tax_receipt.sent',
  TAX_RECEIPT_BATCH_STARTED: 'tax_receipt.batch_started',
  TAX_RECEIPT_BATCH_COMPLETED: 'tax_receipt.batch_completed',

  // Pledges
  PLEDGE_CREATED: 'pledge.created',
  PLEDGE_UPDATED: 'pledge.updated',
  PLEDGE_PAYMENT_RECORDED: 'pledge.payment_recorded',
  PLEDGE_FULFILLED: 'pledge.fulfilled',
  PLEDGE_DELETED: 'pledge.deleted',

  // Matching Gifts
  MATCHING_GIFT_REQUEST_CREATED: 'matching_gift.request_created',
  MATCHING_GIFT_STATUS_UPDATED: 'matching_gift.status_updated',
  MATCHING_GIFT_RECEIVED: 'matching_gift.received',

  // Support
  SUPPORT_TICKET_CREATED: 'support.ticket_created',
  SUPPORT_TICKET_REPLY: 'support.ticket_reply',
  SUPPORT_TICKET_STATUS_CHANGED: 'support.ticket_status_changed',
  SUPPORT_CHAT_SESSION_CREATED: 'support.chat_session_created',
  SUPPORT_CHAT_MESSAGE: 'support.chat_message',
} as const;

export type DomainEvent = (typeof DomainEvents)[keyof typeof DomainEvents];
