import { pool } from '../../infrastructure/database/client.js';
import type { WebhookEventType } from './types.js';

export const webhookRepository = {
  async create(
    orgId: string,
    url: string,
    secret: string,
    events: WebhookEventType[],
    description: string | null,
    enabled: boolean
  ) {
    const result = await pool.query(
      `INSERT INTO webhook_endpoints (organization_id, url, secret, events, description, enabled)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [orgId, url, secret, JSON.stringify(events), description, enabled]
    );
    return result.rows[0];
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
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 3;

    if (data.url !== undefined) {
      sets.push(`url = $${idx}`);
      values.push(data.url);
      idx++;
    }
    if (data.events !== undefined) {
      sets.push(`events = $${idx}`);
      values.push(JSON.stringify(data.events));
      idx++;
    }
    if (data.description !== undefined) {
      sets.push(`description = $${idx}`);
      values.push(data.description);
      idx++;
    }
    if (data.enabled !== undefined) {
      sets.push(`enabled = $${idx}`);
      values.push(data.enabled);
      idx++;
    }

    if (sets.length === 0) return this.getById(orgId, id);

    sets.push('updated_at = NOW()');
    const result = await pool.query(
      `UPDATE webhook_endpoints SET ${sets.join(', ')} WHERE organization_id = $1 AND id = $2 RETURNING *`,
      [orgId, id, ...values]
    );
    return result.rows[0] ?? null;
  },

  async delete(orgId: string, id: string) {
    await pool.query(`DELETE FROM webhook_endpoints WHERE organization_id = $1 AND id = $2`, [
      orgId,
      id,
    ]);
  },

  async getById(orgId: string, id: string) {
    const result = await pool.query(
      `SELECT * FROM webhook_endpoints WHERE organization_id = $1 AND id = $2`,
      [orgId, id]
    );
    return result.rows[0] ?? null;
  },

  async listByOrg(orgId: string) {
    const result = await pool.query(
      `SELECT * FROM webhook_endpoints WHERE organization_id = $1 ORDER BY created_at`,
      [orgId]
    );
    return result.rows;
  },

  async getEndpointsForEvent(orgId: string, eventType: string) {
    const result = await pool.query(
      `SELECT * FROM webhook_endpoints WHERE organization_id = $1 AND enabled = true AND events @> $2::jsonb`,
      [orgId, JSON.stringify([eventType])]
    );
    return result.rows;
  },

  async createDelivery(endpointId: string, eventType: string, payload: Record<string, unknown>) {
    const result = await pool.query(
      `INSERT INTO webhook_deliveries (webhook_endpoint_id, event_type, payload) VALUES ($1, $2, $3) RETURNING *`,
      [endpointId, eventType, JSON.stringify(payload)]
    );
    return result.rows[0];
  },

  async updateDelivery(
    id: string,
    statusCode: number | null,
    responseBody: string | null,
    attempts: number,
    nextRetryAt: string | null
  ) {
    const isSuccess = statusCode !== null && statusCode >= 200 && statusCode <= 299;
    const isDead = !isSuccess && attempts >= 5 && nextRetryAt === null;
    const status = isSuccess ? 'delivered' : isDead ? 'dead' : 'failed';

    await pool.query(
      `UPDATE webhook_deliveries SET status_code = $2, response_body = $3, attempts = $4, next_retry_at = $5,
       status = $6, delivered_at = CASE WHEN $2 BETWEEN 200 AND 299 THEN NOW() ELSE NULL END
       WHERE id = $1`,
      [id, statusCode, responseBody?.slice(0, 1000), attempts, nextRetryAt, status]
    );
  },

  async listDeliveries(endpointId: string, limit = 50) {
    const result = await pool.query(
      `SELECT * FROM webhook_deliveries WHERE webhook_endpoint_id = $1 ORDER BY created_at DESC LIMIT $2`,
      [endpointId, limit]
    );
    return result.rows;
  },

  async getDelivery(endpointId: string, deliveryId: string) {
    const result = await pool.query(
      `SELECT * FROM webhook_deliveries WHERE id = $1 AND webhook_endpoint_id = $2`,
      [deliveryId, endpointId]
    );
    return result.rows[0] ?? null;
  },

  async resetDeliveryForRetry(deliveryId: string) {
    await pool.query(
      `UPDATE webhook_deliveries SET attempts = 0, status = 'pending', next_retry_at = NOW(), delivered_at = NULL,
       status_code = NULL, response_body = NULL WHERE id = $1`,
      [deliveryId]
    );
  },

  async getPendingRetries() {
    const result = await pool.query(
      `SELECT wd.*, we.url, we.secret FROM webhook_deliveries wd
       JOIN webhook_endpoints we ON we.id = wd.webhook_endpoint_id
       WHERE wd.delivered_at IS NULL AND wd.attempts < 5 AND (wd.next_retry_at IS NULL OR wd.next_retry_at <= NOW())
       ORDER BY wd.created_at LIMIT 100`
    );
    return result.rows;
  },
};
