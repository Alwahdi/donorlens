import { webhookService } from './service.js';
import { logger } from '../../infrastructure/observability/index.js';

const RETRY_INTERVAL_MS = 30_000;
let intervalId: ReturnType<typeof setInterval> | null = null;

export function startWebhookWorker() {
  if (intervalId) return;

  logger.info('Webhook retry worker started (interval: 30s)');

  intervalId = setInterval(async () => {
    try {
      await webhookService.retryPending();
    } catch (err) {
      logger.error({ err }, 'Webhook retry worker error');
    }
  }, RETRY_INTERVAL_MS);

  intervalId.unref();
}

export function stopWebhookWorker() {
  if (!intervalId) return;
  clearInterval(intervalId);
  intervalId = null;
  logger.info('Webhook retry worker stopped');
}
