import { Job } from 'bull';
import { render } from '@react-email/render';
import { queues } from '../queues.js';
import { emailService } from '../../email/sendgrid.js';
import { logger } from '../../observability/logger.js';
import type { EmailJob } from '../email-job-types.js';

queues.emails.process('send-email', async (job: Job<EmailJob>) => {
  const { type, payload } = job.data;

  logger.info({ type, jobId: job.id }, 'Processing email job');

  try {
    switch (type) {
      case 'donation-receipt': {
        const { DonationReceiptEmail } =
          await import('../../email/templates/DonationReceiptEmail.js');
        const { to, ...data } = payload;
        const html = await render(DonationReceiptEmail(data));
        await emailService.send({
          to,
          subject: `Donation receipt from ${data.organizationName} — ${data.amount}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'welcome': {
        const { WelcomeEmail } = await import('../../email/templates/WelcomeEmail.js');
        const { to, ...data } = payload;
        const html = await render(WelcomeEmail(data));
        await emailService.send({
          to,
          subject: `Welcome to ${data.organizationName ?? 'DonorLens'}`,
          html,
        });
        break;
      }

      case 'password-changed': {
        const { PasswordChangedEmail } =
          await import('../../email/templates/PasswordChangedEmail.js');
        const { to, ...data } = payload;
        const html = await render(PasswordChangedEmail(data));
        await emailService.send({ to, subject: 'Your password has been changed', html });
        break;
      }

      case 'payment-failed': {
        const { PaymentFailedEmail } = await import('../../email/templates/PaymentFailedEmail.js');
        const { to, ...data } = payload;
        const html = await render(PaymentFailedEmail(data));
        await emailService.send({
          to,
          subject: 'Payment failed',
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'recurring-donation-failed': {
        const { RecurringDonationFailedEmail } =
          await import('../../email/templates/RecurringDonationFailedEmail.js');
        const { to, ...data } = payload;
        const html = await render(RecurringDonationFailedEmail(data));
        await emailService.send({
          to,
          subject: 'Recurring donation payment failed',
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'recurring-donation-canceled': {
        const { RecurringDonationCanceledEmail } =
          await import('../../email/templates/RecurringDonationCanceledEmail.js');
        const { to, ...data } = payload;
        const html = await render(RecurringDonationCanceledEmail(data));
        await emailService.send({
          to,
          subject: 'Recurring donation canceled',
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'recurring-donation-setup': {
        const { RecurringDonationSetupEmail } =
          await import('../../email/templates/RecurringDonationSetupEmail.js');
        const { to, ...data } = payload;
        const html = await render(RecurringDonationSetupEmail(data));
        await emailService.send({
          to,
          subject: `Set up your recurring gift to ${data.organizationName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'refund-issued': {
        const { RefundIssuedEmail } = await import('../../email/templates/RefundIssuedEmail.js');
        const { to, ...data } = payload;
        const html = await render(RefundIssuedEmail(data));
        await emailService.send({
          to,
          subject: `Refund issued — ${data.amount}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-registration': {
        const { EventRegistrationEmail } =
          await import('../../email/templates/EventRegistrationEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventRegistrationEmail(data));
        await emailService.send({
          to,
          subject: `You're registered: ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-attendee-canceled': {
        const { EventAttendeeCanceledEmail } =
          await import('../../email/templates/EventAttendeeCanceledEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventAttendeeCanceledEmail(data));
        await emailService.send({
          to,
          subject: `Registration canceled: ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-reminder': {
        const { EventReminderEmail } = await import('../../email/templates/EventReminderEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventReminderEmail(data));
        await emailService.send({
          to,
          subject: `Reminder: ${data.eventName} is tomorrow`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-updated': {
        const { EventUpdatedEmail } = await import('../../email/templates/EventUpdatedEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventUpdatedEmail(data));
        await emailService.send({
          to,
          subject: `Event updated: ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-canceled': {
        const { EventCanceledEmail } = await import('../../email/templates/EventCanceledEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventCanceledEmail(data));
        await emailService.send({
          to,
          subject: `Event canceled: ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'member-invited': {
        const { MemberInvitedEmail } = await import('../../email/templates/MemberInvitedEmail.js');
        const { to, ...data } = payload;
        const html = await render(MemberInvitedEmail(data));
        await emailService.send({
          to,
          subject: `You've been invited to ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'member-role-changed': {
        const { MemberRoleChangedEmail } =
          await import('../../email/templates/MemberRoleChangedEmail.js');
        const { to, ...data } = payload;
        const html = await render(MemberRoleChangedEmail(data));
        await emailService.send({
          to,
          subject: `Your role has changed in ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'member-removed': {
        const { MemberRemovedEmail } = await import('../../email/templates/MemberRemovedEmail.js');
        const { to, ...data } = payload;
        const html = await render(MemberRemovedEmail(data));
        await emailService.send({
          to,
          subject: `You've been removed from ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'verification-approved': {
        const { VerificationApprovedEmail } =
          await import('../../email/templates/VerificationApprovedEmail.js');
        const { to, ...data } = payload;
        const html = await render(VerificationApprovedEmail(data));
        await emailService.send({ to, subject: `${data.organizationName} is verified!`, html });
        break;
      }

      case 'verification-rejected': {
        const { VerificationRejectedEmail } =
          await import('../../email/templates/VerificationRejectedEmail.js');
        const { to, ...data } = payload;
        const html = await render(VerificationRejectedEmail(data));
        await emailService.send({
          to,
          subject: `Verification update for ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'verification-info-requested': {
        const { VerificationInfoRequestedEmail } =
          await import('../../email/templates/VerificationInfoRequestedEmail.js');
        const { to, ...data } = payload;
        const html = await render(VerificationInfoRequestedEmail(data));
        await emailService.send({
          to,
          subject: `Additional information needed for ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'verification-submitted-admin': {
        const { VerificationSubmittedAdminEmail } =
          await import('../../email/templates/VerificationSubmittedAdminEmail.js');
        const { to, ...data } = payload;
        const html = await render(VerificationSubmittedAdminEmail(data));
        await emailService.send({
          to,
          subject: `New verification request: ${data.organizationName}`,
          html,
        });
        break;
      }

      case 'subscription-payment-failed': {
        const { SubscriptionPaymentFailedEmail } =
          await import('../../email/templates/SubscriptionPaymentFailedEmail.js');
        const { to, ...data } = payload;
        const html = await render(SubscriptionPaymentFailedEmail(data));
        await emailService.send({ to, subject: `Payment failed for your ${data.plan} plan`, html });
        break;
      }

      case 'subscription-created': {
        const { SubscriptionCreatedEmail } =
          await import('../../email/templates/SubscriptionCreatedEmail.js');
        const { to, ...data } = payload;
        const html = await render(SubscriptionCreatedEmail(data));
        await emailService.send({ to, subject: `Your ${data.plan} plan is active`, html });
        break;
      }

      case 'subscription-canceled': {
        const { SubscriptionCanceledEmail } =
          await import('../../email/templates/SubscriptionCanceledEmail.js');
        const { to, ...data } = payload;
        const html = await render(SubscriptionCanceledEmail(data));
        await emailService.send({ to, subject: `Your ${data.plan} plan has been canceled`, html });
        break;
      }

      case 'stripe-connect-activated': {
        const { StripeConnectActivatedEmail } =
          await import('../../email/templates/StripeConnectActivatedEmail.js');
        const { to, ...data } = payload;
        const html = await render(StripeConnectActivatedEmail(data));
        await emailService.send({ to, subject: 'Payments are now live!', html });
        break;
      }

      case 'campaign-goal-reached': {
        const { CampaignGoalReachedEmail } =
          await import('../../email/templates/CampaignGoalReachedEmail.js');
        const { to, ...data } = payload;
        const html = await render(CampaignGoalReachedEmail(data));
        await emailService.send({ to, subject: `Goal reached: ${data.campaignName}`, html });
        break;
      }

      case 'campaign-completed': {
        const { CampaignCompletedEmail } =
          await import('../../email/templates/CampaignCompletedEmail.js');
        const { to, ...data } = payload;
        const html = await render(CampaignCompletedEmail(data));
        await emailService.send({ to, subject: `Campaign completed: ${data.campaignName}`, html });
        break;
      }

      case 'campaign-new-donation': {
        const { CampaignNewDonationEmail } =
          await import('../../email/templates/CampaignNewDonationEmail.js');
        const { to, ...data } = payload;
        const html = await render(CampaignNewDonationEmail(data));
        await emailService.send({ to, subject: `New donation to ${data.campaignName}`, html });
        break;
      }

      case 'weekly-digest': {
        const { WeeklyDigestEmail } = await import('../../email/templates/WeeklyDigestEmail.js');
        const { to, ...data } = payload;
        const html = await render(WeeklyDigestEmail(data));
        await emailService.send({ to, subject: `Weekly digest — ${data.organizationName}`, html });
        break;
      }

      case 'monthly-report': {
        const { MonthlyReportEmail } = await import('../../email/templates/MonthlyReportEmail.js');
        const { to, ...data } = payload;
        const html = await render(MonthlyReportEmail(data));
        await emailService.send({
          to,
          subject: `Monthly report — ${data.month} ${data.year}`,
          html,
        });
        break;
      }

      case 'donor-milestone': {
        const { DonorMilestoneEmail } =
          await import('../../email/templates/DonorMilestoneEmail.js');
        const { to, ...data } = payload;
        const html = await render(DonorMilestoneEmail(data));
        await emailService.send({
          to,
          subject: `Thank you for ${data.milestoneAmount} in giving!`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'post-event-followup': {
        const { PostEventFollowupEmail } =
          await import('../../email/templates/PostEventFollowupEmail.js');
        const { to, ...data } = payload;
        const html = await render(PostEventFollowupEmail(data));
        await emailService.send({
          to,
          subject: `Thanks for attending ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'year-end-tax-receipt': {
        const { YearEndTaxReceiptEmail } =
          await import('../../email/templates/YearEndTaxReceiptEmail.js');
        const { to, ...data } = payload;
        const html = await render(YearEndTaxReceiptEmail(data));
        await emailService.send({
          to,
          subject: `${data.year} Giving Summary — ${data.organizationName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'overdue-tasks': {
        const { OverdueTasksEmail } = await import('../../email/templates/OverdueTasksEmail.js');
        const { to, ...data } = payload;
        const html = await render(OverdueTasksEmail(data));
        await emailService.send({
          to,
          subject: `You have ${data.taskCount} overdue task${data.taskCount === 1 ? '' : 's'}`,
          html,
        });
        break;
      }

      case 'pledge-reminder': {
        const { PledgeReminderEmail } =
          await import('../../email/templates/PledgeReminderEmail.js');
        const { to, ...data } = payload;
        const html = await render(PledgeReminderEmail(data));
        await emailService.send({
          to,
          subject: `Pledge payment reminder — ${data.amount} due ${data.dueDate}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'event-invitation': {
        const { EventInvitationEmail } =
          await import('../../email/templates/EventInvitationEmail.js');
        const { to, ...data } = payload;
        const html = await render(EventInvitationEmail(data));
        await emailService.send({
          to,
          subject: `You're invited to ${data.eventName}`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'notification': {
        const { NotificationEmail } = await import('../../email/templates/NotificationEmail.js');
        const { to, ...data } = payload;
        const html = await render(NotificationEmail(data));
        await emailService.send({
          to,
          subject: data.title,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'notification-digest': {
        const { NotificationDigestEmail } =
          await import('../../email/templates/NotificationDigestEmail.js');
        const { to, ...data } = payload;
        const html = await render(NotificationDigestEmail(data));
        const periodLabel = data.period === 'daily' ? 'Daily' : 'Weekly';
        await emailService.send({
          to,
          subject: `${periodLabel} Notification Digest — ${data.notifications.length} updates`,
          html,
          listUnsubscribe: data.unsubscribeUrl,
        });
        break;
      }

      case 'support-ticket-created': {
        const { SupportTicketCreatedEmail } =
          await import('../../email/templates/SupportTicketCreatedEmail.js');
        const { to, ...data } = payload;
        const html = await render(SupportTicketCreatedEmail(data));
        await emailService.send({
          to,
          subject: `Support ticket received: ${data.ticketTitle}`,
          html,
        });
        break;
      }

      case 'support-ticket-reply': {
        const { SupportTicketReplyEmail } =
          await import('../../email/templates/SupportTicketReplyEmail.js');
        const { to, ...data } = payload;
        const html = await render(SupportTicketReplyEmail(data));
        await emailService.send({
          to,
          subject: `New reply on: ${data.ticketTitle}`,
          html,
        });
        break;
      }

      case 'support-ticket-status': {
        const { SupportTicketStatusEmail } =
          await import('../../email/templates/SupportTicketStatusEmail.js');
        const { to, ...data } = payload;
        const html = await render(SupportTicketStatusEmail(data));
        await emailService.send({
          to,
          subject: `Ticket "${data.ticketTitle}" — ${data.newStatus.replace('_', ' ')}`,
          html,
        });
        break;
      }

      default: {
        const _exhaustive: never = type;
        logger.warn({ type: _exhaustive }, 'Unknown email job type');
      }
    }

    logger.info({ type, jobId: job.id }, 'Email job completed');
  } catch (error) {
    logger.error({ error, type, jobId: job.id }, 'Email job failed');
    throw error;
  }
});
