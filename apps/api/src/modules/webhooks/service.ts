import crypto from 'node:crypto';
import { webhookRepository } from './repository.js';
import { logger } from '../../infrastructure/observability/index.js';
import type { WebhookEventType, WebhookDeliveryStatus } from './types.js';

function generateSecret(): string {
  return `whsec_${crypto.randomBytes(24).toString('hex')}`;
}

function signPayload(payload: string, secret: string): string {
  const timestamp = Math.floor(Date.now() / 1000);
  const signedContent = `${timestamp}.${payload}`;
  const signature = crypto.createHmac('sha256', secret).update(signedContent).digest('hex');
  return `t=${timestamp},v1=${signature}`;
}

export const webhookService = {
  async create(
    orgId: string,
    url: string,
    events: WebhookEventType[],
    description?: string,
    enabled = true
  ) {
    const secret = generateSecret();
    return webhookRepository.create(orgId, url, secret, events, description ?? null, enabled);
  },

  async update(
    orgId: string,
    id: string,
    data: Partial<{
      url: string;
      events: WebhookEventType[];
      description: string | null;
      enabled: boolean;
    }>
  ) {
    return webhookRepository.update(orgId, id, data);
  },

  async delete(orgId: string, id: string) {
    return webhookRepository.delete(orgId, id);
  },

  async getById(orgId: string, id: string) {
    return webhookRepository.getById(orgId, id);
  },

  async listByOrg(orgId: string) {
    return webhookRepository.listByOrg(orgId);
  },

  async listDeliveries(endpointId: string) {
    return webhookRepository.listDeliveries(endpointId);
  },

  async dispatch(orgId: string, eventType: WebhookEventType, payload: Record<string, unknown>) {
    const endpoints = await webhookRepository.getEndpointsForEvent(orgId, eventType);
    if (endpoints.length === 0) return;

    const body = JSON.stringify({
      event: eventType,
      data: payload,
      timestamp: new Date().toISOString(),
    });

    for (const endpoint of endpoints) {
      const delivery = await webhookRepository.createDelivery(endpoint.id, eventType, payload);

      try {
        const signature = signPayload(body, endpoint.secret);
        const response = await fetch(endpoint.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Signature': signature,
            'X-Webhook-Event': eventType,
            'X-Webhook-Delivery': delivery.id,
            'User-Agent': 'DonorLens-Webhooks/1.0',
          },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        await webhookRepository.updateDelivery(
          delivery.id,
          response.status,
          await response.text().catch(() => null),
          1,
          response.ok ? null : retryAt(1)
        );

        if (!response.ok) {
          logger.warn(
            { endpointId: endpoint.id, eventType, status: response.status },
            'Webhook delivery failed'
          );
        }
      } catch (err) {
        logger.error({ err, endpointId: endpoint.id, eventType }, 'Webhook delivery error');
        await webhookRepository.updateDelivery(
          delivery.id,
          null,
          (err as Error).message,
          1,
          retryAt(1)
        );
      }
    }
  },

  async replayDelivery(orgId: string, endpointId: string, deliveryId: string) {
    const endpoint = await webhookRepository.getById(orgId, endpointId);
    if (!endpoint) return null;

    const delivery = await webhookRepository.getDelivery(endpointId, deliveryId);
    if (!delivery) return null;

    const status = (delivery.status ?? deriveStatus(delivery)) as WebhookDeliveryStatus;
    if (status !== 'failed' && status !== 'dead') return null;

    await webhookRepository.resetDeliveryForRetry(deliveryId);
    return { replayed: true };
  },

  async sendTest(orgId: string, endpointId: string) {
    const endpoint = await webhookRepository.getById(orgId, endpointId);
    if (!endpoint) return null;

    const payload = {
      event: 'test',
      data: { message: 'Test webhook from DonorLens' },
      timestamp: new Date().toISOString(),
    };
    const body = JSON.stringify(payload);
    const signature = signPayload(body, endpoint.secret);

    try {
      const response = await fetch(endpoint.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Webhook-Signature': signature,
          'X-Webhook-Event': 'test',
          'User-Agent': 'DonorLens-Webhooks/1.0',
        },
        body,
        signal: AbortSignal.timeout(10_000),
      });

      return {
        success: response.ok,
        statusCode: response.status,
        responseBody: (await response.text().catch(() => null))?.slice(0, 1000) ?? null,
      };
    } catch (err) {
      return {
        success: false,
        statusCode: null,
        responseBody: (err as Error).message,
      };
    }
  },

  async retryPending() {
    const pending = await webhookRepository.getPendingRetries();

    for (const delivery of pending) {
      const body = JSON.stringify({
        event: delivery.event_type,
        data: delivery.payload,
        timestamp: delivery.created_at,
      });

      try {
        const signature = signPayload(body, delivery.secret);
        const response = await fetch(delivery.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Webhook-Signature': signature,
            'X-Webhook-Event': delivery.event_type,
            'X-Webhook-Delivery': delivery.id,
            'User-Agent': 'DonorLens-Webhooks/1.0',
          },
          body,
          signal: AbortSignal.timeout(10_000),
        });

        const attempts = delivery.attempts + 1;
        await webhookRepository.updateDelivery(
          delivery.id,
          response.status,
          await response.text().catch(() => null),
          attempts,
          response.ok ? null : attempts < 5 ? retryAt(attempts) : null
        );
      } catch (err) {
        const attempts = delivery.attempts + 1;
        await webhookRepository.updateDelivery(
          delivery.id,
          null,
          (err as Error).message,
          attempts,
          attempts < 5 ? retryAt(attempts) : null
        );
      }
    }
  },
};

function deriveStatus(delivery: any): WebhookDeliveryStatus {
  if (delivery.delivered_at) return 'delivered';
  if (delivery.attempts >= 5 && !delivery.next_retry_at) return 'dead';
  if (delivery.attempts > 0) return 'failed';
  return 'pending';
}

function retryAt(attempt: number): string {
  // Exponential backoff: 30s, 2m, 8m, 32m
  const delaySeconds = 30 * Math.pow(4, attempt - 1);
  return new Date(Date.now() + delaySeconds * 1000).toISOString();
}
