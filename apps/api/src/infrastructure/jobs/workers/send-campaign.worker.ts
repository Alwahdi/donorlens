import { Job } from 'bull';
import { queues } from '../queues.js';
import { db } from '../../database/kysely.js';
import { emailService } from '../../email/sendgrid.js';
import { logger } from '../../observability/logger.js';

interface SendCampaignJob {
  campaignId: string;
  organizationId: string;
}

const BATCH_SIZE = 50;
const SEND_DELAY_MS = 100; // ~10 sends/sec sliding window
const MAX_RETRIES = 3;
const BASE_RETRY_DELAY_MS = 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}

async function sendWithRetry(
  email: string,
  fromName: string,
  subject: string,
  html: string
): Promise<void> {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      await emailService.send({ to: email, from: fromName, subject, html });
      return;
    } catch (err) {
      if (attempt === MAX_RETRIES) throw err;
      const delay = BASE_RETRY_DELAY_MS * Math.pow(2, attempt - 1);
      logger.warn(
        { email, attempt, maxRetries: MAX_RETRIES, nextDelayMs: delay },
        'Send failed, retrying'
      );
      await sleep(delay);
    }
  }
}

async function loadPendingSends(campaignId: string): Promise<any[]> {
  return db
    .selectFrom('email_campaign_sends' as any)
    .where('campaign_id', '=', campaignId)
    .where('status', '=', 'pending')
    .selectAll()
    .execute() as Promise<any[]>;
}

async function updateSendStatus(
  id: string,
  status: string,
  extra?: Record<string, any>
): Promise<void> {
  await db
    .updateTable('email_campaign_sends' as any)
    .set({ status, ...extra } as any)
    .where('id', '=', id)
    .execute();
}

async function updateCampaignProgress(
  campaignId: string,
  stats: { sent_count: number; failed_count: number; delivered_count: number }
): Promise<void> {
  await db
    .updateTable('email_campaigns')
    .set({
      sent_count: stats.sent_count,
      failed_count: stats.failed_count,
      delivered_count: stats.delivered_count,
      updated_at: new Date(),
    } as any)
    .where('id', '=', campaignId)
    .execute();
}

async function finalizeCampaign(
  campaignId: string,
  sentCount: number,
  failedCount: number,
  deliveredCount: number,
  totalSends: number,
  error?: string
): Promise<void> {
  const allFailed = failedCount === totalSends && totalSends > 0;
  const status = allFailed ? 'failed' : 'sent';

  await db
    .updateTable('email_campaigns')
    .set({
      status,
      sent_count: sentCount,
      failed_count: failedCount,
      delivered_count: deliveredCount,
      sent_at: new Date(),
      updated_at: new Date(),
      ...(error && allFailed ? { error_message: error } : {}),
    } as any)
    .where('id', '=', campaignId)
    .execute();
}

queues.emails.process('send-campaign', async (job: Job<SendCampaignJob>) => {
  const { campaignId, organizationId } = job.data;

  logger.info({ campaignId, organizationId }, 'Processing send-campaign job');

  try {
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
        .set({ status: 'failed', error_message: 'Missing subject or HTML content', updated_at: new Date() } as any)
        .where('id', '=', campaignId)
        .execute();
      return;
    }

    // Resume from failure: only fetch pending sends
    const sends = await loadPendingSends(campaignId);

    if (sends.length === 0) {
      logger.info({ campaignId }, 'No pending sends for campaign');
      await finalizeCampaign(campaignId, 0, 0, 0, 0);
      return;
    }

    // Load existing progress (for resume scenarios)
    const existingSentCount = Number(c.sentCount ?? c.sent_count ?? 0);
    const existingFailedCount = Number(c.failedCount ?? c.failed_count ?? 0);
    const existingDeliveredCount = Number(c.deliveredCount ?? c.delivered_count ?? 0);

    let sentCount = existingSentCount;
    let failedCount = existingFailedCount;
    let deliveredCount = existingDeliveredCount;

    const totalPending = sends.length;
    const totalBatches = Math.ceil(totalPending / BATCH_SIZE);
    let lastError = '';

    for (let batchIdx = 0; batchIdx < totalBatches; batchIdx++) {
      const batchStart = batchIdx * BATCH_SIZE;
      const batch = sends.slice(batchStart, batchStart + BATCH_SIZE);

      for (let i = 0; i < batch.length; i++) {
        const send = batch[i];
        const email = send.email ?? send.email;

        if (!email) {
          await updateSendStatus(send.id, 'failed', { error_message: 'No email address' });
          failedCount++;
          continue;
        }

        try {
          await sendWithRetry(email, fromName, subject, htmlContent);
          await updateSendStatus(send.id, 'sent', { sent_at: new Date() });
          sentCount++;
          deliveredCount++;
        } catch (err: any) {
          const errorMsg = err?.message || 'Unknown error';
          logger.warn(
            { err, sendId: send.id, email },
            'Failed to send campaign email after all retries'
          );
          await updateSendStatus(send.id, 'failed', { error_message: errorMsg });
          failedCount++;
          lastError = errorMsg;
        }

        // Rate limiting: 100ms between each send (~10/sec sliding window)
        if (i < batch.length - 1) {
          await sleep(SEND_DELAY_MS);
        }
      }

      // Update campaign progress after each batch
      await updateCampaignProgress(campaignId, {
        sent_count: sentCount,
        failed_count: failedCount,
        delivered_count: deliveredCount,
      });

      const processed = Math.min((batchIdx + 1) * BATCH_SIZE, totalPending);
      logger.info(
        {
          campaignId,
          batch: `${batchIdx + 1}/${totalBatches}`,
          processed,
          total: totalPending,
          sentCount,
          failedCount,
        },
        `Batch ${batchIdx + 1}/${totalBatches} complete: ${processed}/${totalPending} processed, ${failedCount} failed`
      );

      // Update job progress for Bull UI
      await job.progress(Math.round((processed / totalPending) * 100));
    }

    // Finalize campaign
    const totalSends = sentCount + failedCount;
    await finalizeCampaign(campaignId, sentCount, failedCount, deliveredCount, totalSends, lastError);

    logger.info(
      { campaignId, sentCount, failedCount, deliveredCount, total: totalPending },
      'Campaign send completed'
    );
  } catch (error: any) {
    logger.error({ error, campaignId }, 'Campaign send job failed catastrophically');

    try {
      await db
        .updateTable('email_campaigns')
        .set({
          status: 'failed',
          error_message: error?.message || 'Unexpected worker failure',
          updated_at: new Date(),
        } as any)
        .where('id', '=', campaignId)
        .execute();
    } catch (dbErr) {
      logger.error({ dbErr, campaignId }, 'Failed to mark campaign as failed');
    }

    throw error;
  }
});
