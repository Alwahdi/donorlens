import { eventBus } from '../bus.js';
import { DomainEvents } from '../domain-events.js';
import { createNotification } from '../../../modules/notifications/service.js';
import { logger } from '../../observability/logger.js';

function fmt(amount: number) {
  return `$${(amount / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`;
}

// ─── Donations ──────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.DONATION_CREATED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'donation_received',
    category: 'donations',
    title: 'New donation received',
    message: e.data?.donorName
      ? `${e.data.donorName} donated ${fmt(e.data?.amountCents ?? 0)}`
      : `New donation of ${fmt(e.data?.amountCents ?? 0)}`,
    data: { donationId: e.donationId, ...e.data },
    actionUrl: `/dashboard/donations`,
    groupKey: `donations:${e.organizationId}`,
  });
});

eventBus.subscribe(DomainEvents.DONATION_FAILED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'donation_failed',
    category: 'donations',
    title: 'Donation payment failed',
    message: e.failureMessage || 'A donation payment has failed',
    data: { donationId: e.donationId, ...e.data },
    actionUrl: `/dashboard/donations`,
    groupKey: `donations:failed:${e.organizationId}`,
  });
});

eventBus.subscribe(DomainEvents.DONATION_REFUNDED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'donation_refunded',
    category: 'donations',
    title: 'Donation refunded',
    message: `A donation of ${fmt(e.amountCents ?? 0)} was refunded`,
    data: { donationId: e.donationId, ...e.data },
    actionUrl: `/dashboard/donations`,
    groupKey: `donations:refunded:${e.organizationId}`,
  });
});

// ─── Campaigns ──────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.CAMPAIGN_GOAL_REACHED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'goal_reached',
    category: 'campaigns',
    title: 'Campaign goal reached!',
    message: `"${e.data?.name ?? 'Campaign'}" has reached its fundraising goal`,
    data: { campaignId: e.campaignId, ...e.data },
    actionUrl: `/dashboard/campaigns/${e.campaignId}`,
    groupKey: `campaign:${e.campaignId}`,
  });
});

eventBus.subscribe(DomainEvents.CAMPAIGN_COMPLETED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'campaign_ended',
    category: 'campaigns',
    title: 'Campaign completed',
    message: `"${e.data?.name ?? 'Campaign'}" has been completed`,
    data: { campaignId: e.campaignId, ...e.data },
    actionUrl: `/dashboard/campaigns/${e.campaignId}`,
    groupKey: `campaign:${e.campaignId}`,
  });
});

// ─── Events ─────────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.EVENT_ATTENDEE_REGISTERED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'attendee_registered',
    category: 'events',
    title: 'New event registration',
    message:
      `${e.data?.firstName ?? ''} ${e.data?.lastName ?? ''} registered for "${e.data?.eventName ?? 'event'}"`.trim(),
    data: { eventId: e.eventId, attendeeId: e.attendeeId, ...e.data },
    actionUrl: `/dashboard/events/${e.eventId}`,
    groupKey: `event:${e.eventId}:registrations`,
  });
});

// ─── Tasks ──────────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.TASK_OVERDUE, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    userId: e.assignedTo ?? null,
    type: 'task_overdue',
    category: 'tasks',
    title: 'Task overdue',
    message: `"${e.title ?? 'Task'}" is past due`,
    data: { taskId: e.taskId },
    actionUrl: `/dashboard/tasks`,
  });
});

eventBus.subscribe(DomainEvents.TASK_COMPLETED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'task_completed',
    category: 'tasks',
    title: 'Task completed',
    message: `"${e.data?.title ?? 'Task'}" has been marked complete`,
    data: { taskId: e.taskId },
    actionUrl: `/dashboard/tasks`,
  });
});

// ─── Members ────────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.MEMBER_INVITED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    actorId: e.invitedBy ?? null,
    type: 'member_invited',
    category: 'members',
    title: 'New team member invited',
    message: `${e.email} was invited to join the organization`,
    data: { email: e.email, role: e.role },
  });
});

eventBus.subscribe(DomainEvents.MEMBER_REMOVED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'member_removed',
    category: 'members',
    title: 'Team member removed',
    message: `A team member was removed from the organization`,
    data: { memberId: e.memberId },
  });
});

// ─── Onboarding / Verification ──────────────────────────────────────────────

eventBus.subscribe(DomainEvents.ONBOARDING_APPROVED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'verification_approved',
    category: 'onboarding',
    title: 'Organization verified!',
    message: 'Your organization has been verified. You can now accept donations.',
    actionUrl: '/dashboard',
  });
});

eventBus.subscribe(DomainEvents.ONBOARDING_REJECTED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'verification_rejected',
    category: 'onboarding',
    title: 'Verification not approved',
    message: e.reason || 'Your verification request was not approved. Please review and resubmit.',
    actionUrl: '/onboarding',
  });
});

eventBus.subscribe(DomainEvents.ONBOARDING_INFO_REQUESTED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'verification_info_requested',
    category: 'onboarding',
    title: 'Additional information needed',
    message: e.reason || 'We need more information to complete your verification.',
    actionUrl: '/onboarding',
  });
});

// ─── Payments / Billing ─────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.STRIPE_CONNECT_ACTIVATED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'stripe_connected',
    category: 'payments',
    title: 'Payment processing enabled',
    message: 'Your Stripe account is now active. You can accept online donations.',
    actionUrl: '/dashboard/billing',
  });
});

eventBus.subscribe(DomainEvents.SUBSCRIPTION_PAYMENT_FAILED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'subscription_payment_failed',
    category: 'payments',
    title: 'Subscription payment failed',
    message: 'Your subscription payment failed. Please update your payment method.',
    actionUrl: '/dashboard/billing',
  });
});

// ─── Offline Payments ───────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.OFFLINE_PAYMENT_REPORTED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'offline_payment_reported',
    category: 'payments',
    title: 'Offline payment reported',
    message: `${e.data?.donorName ?? 'A donor'} reported a ${e.data?.paymentMethod ?? 'offline'} payment`,
    data: { reportId: e.reportId, ...e.data },
    actionUrl: '/dashboard/offline-payments',
  });
});

eventBus.subscribe(DomainEvents.OFFLINE_PAYMENT_CONFIRMED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'offline_payment_confirmed',
    category: 'payments',
    title: 'Offline payment confirmed',
    message: `An offline payment has been confirmed and recorded`,
    data: { reportId: e.reportId },
    actionUrl: '/dashboard/offline-payments',
  });
});

// ─── AI ─────────────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.AI_INSIGHT_GENERATED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'ai_insight',
    category: 'ai',
    title: 'New AI insight',
    message: e.summary || 'A new AI-generated insight is available',
    data: { insightId: e.insightId },
    actionUrl: '/dashboard/insights',
    expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
  });
});

// ─── Workflows ──────────────────────────────────────────────────────────────

eventBus.subscribe(DomainEvents.WORKFLOW_RUN_FAILED, async (e) => {
  await createNotification({
    organizationId: e.organizationId,
    type: 'workflow_failed',
    category: 'workflows',
    title: 'Workflow run failed',
    message: `Workflow "${e.data?.workflowName ?? ''}" encountered an error`,
    data: { workflowId: e.workflowId, runId: e.runId },
    actionUrl: '/dashboard/workflows',
  });
});

logger.info('Notification event handlers registered');
