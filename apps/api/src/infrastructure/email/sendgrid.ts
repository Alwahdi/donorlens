/**
 * Email Service (SendGrid)
 *
 * Production-ready email service with React Email template rendering.
 */

import sgMail from '@sendgrid/mail';
import { render } from '@react-email/render';
import { DonationReceiptEmail } from './templates/DonationReceiptEmail.js';
import { WelcomeEmail } from './templates/WelcomeEmail.js';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';
import { CircuitBreaker } from '../resilience/circuit-breaker.js';

// =============================================================================
// Types
// =============================================================================

export interface EmailOptions {
  to: string | string[];
  from?: string;
  subject: string;
  html?: string;
  text?: string;
  templateId?: string;
  templateData?: Record<string, unknown>;
  listUnsubscribe?: string;
  attachments?: Array<{
    content: string;
    filename: string;
    type?: string;
    disposition?: string;
  }>;
}

export interface EmailService {
  send(options: EmailOptions): Promise<void>;
  sendTemplate(templateId: string, to: string, data: Record<string, unknown>): Promise<void>;
}

// =============================================================================
// SendGrid Email Service
// =============================================================================

class SendGridEmailService implements EmailService {
  private readonly defaultFrom: string;
  private readonly enabled: boolean;
  private readonly breaker: CircuitBreaker;

  constructor() {
    this.defaultFrom = env.SENDGRID_FROM_EMAIL || 'noreply@donorlens.ai';
    this.enabled = !!env.SENDGRID_API_KEY;
    this.breaker = new CircuitBreaker({
      name: 'sendgrid',
      failureThreshold: 5,
      resetTimeout: 30_000,
      isTransient: (err: unknown) => {
        if (err && typeof err === 'object' && 'code' in err) {
          const code = (err as { code: number }).code;
          return code >= 500 || code === 429;
        }
        return err instanceof Error && err.message.includes('ECONNREFUSED');
      },
    });

    if (this.enabled) {
      sgMail.setApiKey(env.SENDGRID_API_KEY!);
      logger.info('SendGrid email service initialized');
    } else {
      logger.warn('SendGrid API key not configured, emails will be logged only');
    }
  }

  async send(options: EmailOptions): Promise<void> {
    const {
      to,
      from = this.defaultFrom,
      subject,
      html,
      text,
      templateId,
      templateData,
      listUnsubscribe,
      attachments,
    } = options;

    if (!this.enabled) {
      logger.info({ to, subject, templateId }, '[EMAIL DISABLED] Would send email');
      return;
    }

    await this.breaker.execute(async () => {
      const msg: any = {
        to,
        from,
        subject,
      };

      if (templateId) {
        msg.templateId = templateId;
        msg.dynamicTemplateData = templateData || {};
      } else {
        if (html) msg.html = html;
        if (text) msg.text = text;
      }

      if (listUnsubscribe) {
        msg.headers = {
          'List-Unsubscribe': `<${listUnsubscribe}>`,
          'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
        };
      }

      if (attachments) {
        msg.attachments = attachments;
      }

      try {
        await sgMail.send(msg);
        logger.info({ to, subject, templateId }, 'Email sent successfully');
      } catch (error) {
        logger.error({ err: error, to, subject, templateId }, 'Failed to send email');
        throw error;
      }
    });
  }

  async sendTemplate(templateId: string, to: string, data: Record<string, unknown>): Promise<void> {
    await this.send({
      to,
      subject: '', // Subject comes from template
      templateId,
      templateData: data,
    });
  }
}

// =============================================================================
// Mock Email Service (Development)
// =============================================================================

class MockEmailService implements EmailService {
  async send(options: EmailOptions): Promise<void> {
    logger.info(
      {
        to: options.to,
        subject: options.subject,
        templateId: options.templateId,
      },
      '[MOCK EMAIL] Email would be sent'
    );
  }

  async sendTemplate(templateId: string, to: string, data: Record<string, unknown>): Promise<void> {
    logger.info({ templateId, to, data }, '[MOCK EMAIL] Template email would be sent');
  }
}

// =============================================================================
// Email Templates
// =============================================================================

export const EmailTemplate = {
  // Authentication
  WELCOME: 'd-welcome',
  VERIFY_EMAIL: 'd-verify-email',
  RESET_PASSWORD: 'd-reset-password',
  PASSWORD_CHANGED: 'd-password-changed',

  // MFA
  MFA_ENABLED: 'd-mfa-enabled',
  MFA_DISABLED: 'd-mfa-disabled',
  MFA_RECOVERY_CODES: 'd-mfa-recovery-codes',

  // Donations
  DONATION_RECEIPT: 'd-donation-receipt',
  RECURRING_DONATION_RECEIPT: 'd-recurring-donation-receipt',
  DONATION_FAILED: 'd-donation-failed',

  // Campaigns
  CAMPAIGN_CREATED: 'd-campaign-created',
  CAMPAIGN_COMPLETED: 'd-campaign-completed',
  CAMPAIGN_MILESTONE: 'd-campaign-milestone',

  // Organization
  MEMBER_INVITED: 'd-member-invited',
  MEMBER_REMOVED: 'd-member-removed',
  ROLE_CHANGED: 'd-role-changed',

  // Notifications
  WEEKLY_SUMMARY: 'd-weekly-summary',
  MONTHLY_REPORT: 'd-monthly-report',
} as const;

// =============================================================================
// Helper Functions
// =============================================================================

/**
 * Send welcome email to new user
 */
export async function sendWelcomeEmail(
  to: string,
  data: { name: string; loginUrl: string; organizationName?: string }
): Promise<void> {
  const html = await render(
    WelcomeEmail({
      name: data.name,
      loginUrl: data.loginUrl,
      organizationName: data.organizationName,
    })
  );
  await emailService.send({
    to,
    subject: `Welcome to ${data.organizationName ?? 'DonorLens'}`,
    html,
  });
}

/**
 * Send password reset email
 */
export async function sendPasswordResetEmail(
  to: string,
  data: { name: string; resetUrl: string; expiresIn: string }
): Promise<void> {
  await emailService.sendTemplate(EmailTemplate.RESET_PASSWORD, to, data);
}

/**
 * Send donation receipt email
 */
export async function sendDonationReceipt(
  to: string,
  data: {
    donorName: string;
    amount: string;
    date: string;
    receiptNumber: string;
    organizationName: string;
    isRecurring?: boolean;
    recurringFrequency?: string;
    taxEin?: string;
  }
): Promise<void> {
  const html = await render(DonationReceiptEmail(data));
  await emailService.send({
    to,
    subject: `Donation receipt from ${data.organizationName} — ${data.amount}`,
    html,
  });
}

/**
 * Send team member invitation
 */
export async function sendMemberInvitation(
  to: string,
  data: {
    inviterName: string;
    organizationName: string;
    role: string;
    inviteUrl: string;
  }
): Promise<void> {
  await emailService.sendTemplate(EmailTemplate.MEMBER_INVITED, to, data);
}

// =============================================================================
// Factory
// =============================================================================

function createEmailService(): EmailService {
  if (env.NODE_ENV === 'test') {
    return new MockEmailService();
  }

  return new SendGridEmailService();
}

export const emailService = createEmailService();
