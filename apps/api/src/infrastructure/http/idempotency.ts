/**
 * Idempotency Service
 *
 * Prevent duplicate processing of requests (critical for payments/donations).
 *
 * Usage:
 *   app.post('/api/donations', {
 *     preHandler: [requireAuth(), requireIdempotencyKey()],
 *   }, async (request, reply) => {
 *     // Process donation
 *     const donation = await donationService.create(...);
 *
 *     // Store response for idempotency
 *     await storeIdempotencyResponse(request, reply, 201, donation);
 *
 *     return sendCreated(reply, donation);
 *   });
 */

import { randomUUID } from 'crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import { db } from '../database/kysely.js';
import { logger } from '../observability/logger.js';

/**
 * Require idempotency key header
 */
export function requireIdempotencyKey() {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    const key = request.headers['idempotency-key'] as string;

    if (!key) {
      return reply.code(400).send({
        success: false,
        error: {
          message: 'Idempotency-Key header is required for this operation',
          code: 'MISSING_IDEMPOTENCY_KEY',
          statusCode: 400,
        },
      });
    }

    // Validate key format (should be UUID or similar)
    if (key.length < 16 || key.length > 255) {
      return reply.code(400).send({
        success: false,
        error: {
          message: 'Invalid Idempotency-Key format (use UUID)',
          code: 'INVALID_IDEMPOTENCY_KEY',
          statusCode: 400,
        },
      });
    }

    const tenant = (request as any).tenant;
    const organizationId = tenant?.organizationId;

    if (!organizationId) {
      // Skip idempotency check if no org context
      (request as any).idempotencyKey = key;
      return;
    }

    // Check if this key was already processed
    const existing = await db
      .selectFrom('idempotency_keys')
      .where('idempotency_key', '=', key)
      .where('organization_id', '=', organizationId)
      .where('expires_at', '>', new Date())
      .selectAll()
      .executeTakeFirst();

    if (existing) {
      logger.info(
        { idempotencyKey: key, organizationId },
        'Idempotency key already processed, returning cached response'
      );

      // Return cached response
      return reply
        .code(existing.status_code)
        .header('X-Idempotent-Replayed', 'true')
        .send(existing.response_body);
    }

    // Store key for later
    (request as any).idempotencyKey = key;
  };
}

/**
 * Store idempotency response
 *
 * Call this AFTER successfully processing the request.
 */
export async function storeIdempotencyResponse(
  request: FastifyRequest,
  reply: FastifyReply,
  statusCode: number,
  responseBody: any
): Promise<void> {
  const key = (request as any).idempotencyKey;
  if (!key) {
    return; // No idempotency key
  }

  const tenant = (request as any).tenant;
  const user = (request as any).user;
  const organizationId = tenant?.organizationId;

  if (!organizationId) {
    return;
  }

  try {
    await db
      .insertInto('idempotency_keys')
      .values({
        id: randomUUID(),
        idempotency_key: key,
        organization_id: organizationId,
        user_id: user?.id,
        request_method: request.method,
        request_path: request.url,
        request_body: (request.body ? JSON.stringify(request.body) : null) as any,
        status_code: statusCode,
        response_body: JSON.stringify(responseBody) as any,
        request_id: (request as any).id || (request as any).context?.requestId,
        processed_at: new Date(),
        created_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours
      })
      .execute();

    logger.debug({ idempotencyKey: key, organizationId }, 'Stored idempotency response');
  } catch (error) {
    // Don't fail the request if we can't store the idempotency key
    logger.error({ error, idempotencyKey: key }, 'Failed to store idempotency key');
  }
}

/**
 * Clean up expired idempotency keys
 *
 * Run this periodically (e.g., daily via cron job).
 */
export async function cleanupExpiredIdempotencyKeys(): Promise<number> {
  const result = await db
    .deleteFrom('idempotency_keys')
    .where('expires_at', '<', new Date())
    .executeTakeFirst();

  const deletedCount = Number(result.numDeletedRows || 0);

  logger.info({ deletedCount }, 'Cleaned up expired idempotency keys');

  return deletedCount;
}

/**
 * Idempotent wrapper for async functions
 *
 * Usage:
 *   const donation = await withIdempotency(
 *     request,
 *     () => donationService.create(orgId, data, userId)
 *   );
 */
export async function withIdempotency<T>(
  request: FastifyRequest,
  fn: () => Promise<T>
): Promise<T> {
  const key = (request as any).idempotencyKey;

  if (!key) {
    // No idempotency key, just execute
    return fn();
  }

  const tenant = (request as any).tenant;
  const organizationId = tenant?.organizationId;

  if (!organizationId) {
    return fn();
  }

  // Check if already processed
  const existing = await db
    .selectFrom('idempotency_keys')
    .where('idempotency_key', '=', key)
    .where('organization_id', '=', organizationId)
    .where('expires_at', '>', new Date())
    .selectAll()
    .executeTakeFirst();

  if (existing) {
    // Return cached result
    return JSON.parse(existing.response_body as unknown as string);
  }

  // Execute function
  const result = await fn();

  // Store result
  await db
    .insertInto('idempotency_keys')
    .values({
      id: randomUUID(),
      idempotency_key: key,
      organization_id: organizationId,
      user_id: (request as any).user?.id,
      request_method: request.method,
      request_path: request.url,
      request_body: (request.body ? JSON.stringify(request.body) : null) as any,
      status_code: 200,
      response_body: JSON.stringify(result) as any,
      request_id: (request as any).id,
      created_at: new Date(),
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000),
    } as any)
    .execute();

  return result;
}
