import { Job } from 'bull';
import { render } from '@react-email/render';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { emailService } from '../../email/sendgrid.js';
import { logger } from '../../observability/logger.js';

interface SendCampaignJob {
  campaignId: string;
  organizationId: string;
}

queues.emails.process('send-campaign', async (job: Job<SendCampaignJob>) => {
  const { campaignId, organizationId } = job.data;

  logger.info({ campaignId, organizationId }, 'Processing send-campaign job');

  try {
    // Load campaign
    const campaign = await db
      .selectFrom('email_campaigns')
      .where('id', '=', campaignId)
      .where('organization_id', '=', organizationId)
      .selectAll()
      .executeTakeFirst();

    if (!campaign) {
      logger.error({ campaignId }, 'Campaign not found');
      return;
    }

    const c = campaign as any;
    const subject = c.subject ?? c.name;
    const htmlContent = c.htmlContent ?? c.html_content;
    const fromName = c.fromName ?? c.from_name ?? 'DonorLens';

    if (!subject || !htmlContent) {
      logger.error({ campaignId }, 'Campaign missing subject or HTML content');
      await db
        .updateTable('email_campaigns')
        .set({ status: 'failed', updated_at: new Date() } as any)
        .where('id', '=', campaignId)
        .execute();
      return;
    }

    // Load pending send records
    const sends = await db
      .selectFrom('email_campaign_sends' as any)
      .where('campaign_id', '=', campaignId)
      .where('status', '=', 'pending')
      .selectAll()
      .execute() as any[];

    if (sends.length === 0) {
      logger.info({ campaignId }, 'No pending sends for campaign');
      await db
        .updateTable('email_campaigns')
        .set({ status: 'sent', sent_at: new Date(), updated_at: new Date() } as any)
        .where('id', '=', campaignId)
        .execute();
      return;
    }

    let sentCount = 0;
    let failedCount = 0;

    for (const send of sends) {
      const email = send.email;
      if (!email) {
        failedCount++;
        continue;
      }

      try {
        const response = await emailService.send({
          to: email,
          from: fromName,
          subject,
          html: htmlContent,
        });

        await db
          .updateTable('email_campaign_sends' as any)
          .set({ status: 'sent', sent_at: new Date() } as any)
          .where('id', '=', send.id)
          .execute();

        sentCount++;
      } catch (err) {
        logger.warn({ err, sendId: send.id, email }, 'Failed to send campaign email');

        await db
          .updateTable('email_campaign_sends' as any)
          .set({ status: 'failed' } as any)
          .where('id', '=', send.id)
          .execute();

        failedCount++;
      }

      // Throttle: ~10 emails/sec to avoid SendGrid rate limits
      if (sentCount % 10 === 0) {
        await new Promise((r) => setTimeout(r, 1000));
      }
    }

    // Update campaign stats
    await db
      .updateTable('email_campaigns')
      .set({
        status: 'sent',
        sent_count: sentCount,
        sent_at: new Date(),
        updated_at: new Date(),
      } as any)
      .where('id', '=', campaignId)
      .execute();

    logger.info(
      { campaignId, sentCount, failedCount, total: sends.length },
      'Campaign send completed'
    );
  } catch (error) {
    logger.error({ error, campaignId }, 'Campaign send job failed');

    await db
      .updateTable('email_campaigns')
      .set({ status: 'failed', updated_at: new Date() } as any)
      .where('id', '=', campaignId)
      .execute();

    throw error;
  }
});
