/**
 * Durable Event Bus
 *
 * Wraps the in-memory EventBus to make financial/critical events durable.
 * Critical events are written to the `domain_events_outbox` table within the
 * caller's database transaction, then polled by a Bull worker that dispatches
 * them to the in-memory handlers.
 *
 * Non-critical events bypass the outbox and go straight to the in-memory bus.
 */

import { DomainEvents } from './domain-events.js';
import { eventBus } from './bus.js';
import { logger } from '../observability/logger.js';
import type { Kysely } from 'kysely';

// Events that MUST survive process restarts
const CRITICAL_EVENTS = new Set<string>([
  // Donations
  DomainEvents.DONATION_CREATED,
  DomainEvents.DONATION_COMPLETED,
  DomainEvents.DONATION_FAILED,
  DomainEvents.DONATION_REFUNDED,
  DomainEvents.DONATION_RECURRING_CANCELED,
  DomainEvents.DONATION_DISPUTED,
  DomainEvents.DONATION_DISPUTE_CLOSED,

  // Subscriptions / Billing
  DomainEvents.SUBSCRIPTION_CREATED,
  DomainEvents.SUBSCRIPTION_CANCELED,
  DomainEvents.SUBSCRIPTION_PAYMENT_FAILED,

  // Stripe Connect
  DomainEvents.STRIPE_CONNECT_ACTIVATED,

  // Offline Payments
  DomainEvents.OFFLINE_PAYMENT_REPORTED,
  DomainEvents.OFFLINE_PAYMENT_CONFIRMED,
  DomainEvents.OFFLINE_PAYMENT_REJECTED,

  // Recurring Donations
  DomainEvents.RECURRING_DONATION_CREATED,
  DomainEvents.RECURRING_DONATION_CANCELED,
  DomainEvents.RECURRING_DONATION_PAYMENT_FAILED,
  DomainEvents.RECURRING_DONATION_PAYMENT_RETRIED,
  DomainEvents.RECURRING_DONATION_DUNNING_ESCALATED,

  // Tax Receipts (financial record)
  DomainEvents.TAX_RECEIPT_GENERATED,
  DomainEvents.TAX_RECEIPT_SENT,
]);

export function isCriticalEvent(event: string): boolean {
  return CRITICAL_EVENTS.has(event);
}

/**
 * Write a critical event to the outbox within an existing transaction.
 * Call this inside your service's DB transaction so the event is atomically
 * committed with the domain state change.
 */
export async function writeToOutbox(
  trx: Kysely<Record<string, unknown>>,
  event: string,
  payload: unknown,
  organizationId?: string
): Promise<void> {
  await (trx as Kysely<Record<string, unknown>>)
    .insertInto('domain_events_outbox' as never)
    .values({
      event_name: event,
      payload: JSON.stringify(payload),
      organization_id: organizationId ?? null,
    } as never)
    .execute();

  logger.debug({ event, organizationId }, 'Event written to outbox');
}

/**
 * Publish an event — routes to outbox (if critical + trx provided) or in-memory bus.
 *
 * @param event   Domain event name
 * @param payload Event payload
 * @param opts    Optional: pass `trx` for transactional outbox, `organizationId` for indexing
 */
export async function durablePublish<T = unknown>(
  event: string,
  payload: T,
  opts?: { trx?: Kysely<Record<string, unknown>>; organizationId?: string }
): Promise<void> {
  if (isCriticalEvent(event) && opts?.trx) {
    await writeToOutbox(opts.trx, event, payload, opts.organizationId);
    return;
  }

  // Non-critical or no transaction — fire through in-memory bus directly
  if (isCriticalEvent(event) && !opts?.trx) {
    logger.warn(
      { event },
      'Critical event published without transaction — falling back to in-memory bus'
    );
  }

  await eventBus.publish(event, payload);
}

/**
 * Process unprocessed outbox entries — called by the outbox poller worker.
 * Marks each entry as processed after successfully dispatching to the in-memory bus.
 */
export async function processOutbox(
  db: Kysely<Record<string, unknown>>,
  batchSize = 100
): Promise<number> {
  const rows = (await (db as Kysely<Record<string, unknown>>)
    .selectFrom('domain_events_outbox' as never)
    .selectAll()
    .where('processed_at' as never, 'is', null)
    .orderBy('created_at' as never, 'asc')
    .limit(batchSize)
    .execute()) as Array<{
    id: number;
    event_name: string;
    payload: unknown;
  }>;

  if (rows.length === 0) return 0;

  let processed = 0;

  for (const row of rows) {
    try {
      const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;

      await eventBus.publish(row.event_name, payload);

      await (db as Kysely<Record<string, unknown>>)
        .updateTable('domain_events_outbox' as never)
        .set({ processed_at: new Date().toISOString() } as never)
        .where('id' as never, '=', row.id as never)
        .execute();

      processed++;
    } catch (error) {
      logger.error(
        { err: error, outboxId: row.id, event: row.event_name },
        'Failed to process outbox entry'
      );

      await (db as Kysely<Record<string, unknown>>)
        .updateTable('domain_events_outbox' as never)
        .set({
          error: error instanceof Error ? error.message : String(error),
        } as never)
        .where('id' as never, '=', row.id as never)
        .execute();
    }
  }

  logger.info({ processed, total: rows.length }, 'Outbox batch processed');
  return processed;
}
