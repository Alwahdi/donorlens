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
} as const;

export type DomainEvent = (typeof DomainEvents)[keyof typeof DomainEvents];
