import { db } from '../database/kysely.js';
import { logger } from '../observability/logger.js';
import { eventBus } from './bus.js';

type DLQStatus = 'pending' | 'retrying' | 'permanently_failed';

const RETRY_DELAYS_MS = [
  60_000, // 1 min
  300_000, // 5 min
  1_800_000, // 30 min
];

interface DLQFilters {
  status?: DLQStatus;
  eventType?: string;
  organizationId?: string;
  page?: number;
  limit?: number;
}

export const deadLetterQueue = {
  async addToDeadLetter(
    eventType: string,
    payload: unknown,
    error: unknown,
    organizationId?: string
  ): Promise<void> {
    const errorObj = error instanceof Error ? error : new Error(String(error));
    const nextRetryAt = new Date(Date.now() + RETRY_DELAYS_MS[0]);

    try {
      await db
        .insertInto('dead_letter_events' as never)
        .values({
          event_type: eventType,
          payload: JSON.stringify(payload),
          error_message: errorObj.message,
          error_stack: errorObj.stack ?? null,
          attempts: 1,
          max_attempts: 3,
          status: 'pending',
          next_retry_at: nextRetryAt.toISOString(),
          organization_id: organizationId ?? null,
        } as never)
        .execute();

      logger.warn({ eventType, organizationId }, 'Event added to dead-letter queue');
    } catch (err) {
      logger.error({ err, eventType }, 'Failed to write to dead-letter queue');
    }
  },

  async retryPendingEvents(): Promise<number> {
    const now = new Date().toISOString();

    const rows = (await db
      .selectFrom('dead_letter_events' as never)
      .selectAll()
      .where('next_retry_at' as never, '<=', now as never)
      .where('status' as never, '!=', 'permanently_failed' as never)
      .where((eb: any) => eb('attempts' as never, '<', eb.ref('max_attempts' as never)))
      .orderBy('next_retry_at' as never, 'asc')
      .limit(50)
      .execute()) as Array<{
      id: string;
      eventType: string;
      payload: unknown;
      attempts: number;
      maxAttempts: number;
    }>;

    if (rows.length === 0) return 0;

    let retried = 0;

    for (const row of rows) {
      const attempt = row.attempts + 1;

      try {
        await db
          .updateTable('dead_letter_events' as never)
          .set({ status: 'retrying', updated_at: new Date().toISOString() } as never)
          .where('id' as never, '=', row.id as never)
          .execute();

        const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
        await eventBus.publish(row.eventType, payload);

        // Success — remove from DLQ
        await db
          .deleteFrom('dead_letter_events' as never)
          .where('id' as never, '=', row.id as never)
          .execute();

        retried++;
        logger.info({ id: row.id, eventType: row.eventType }, 'DLQ event retried successfully');
      } catch (retryError) {
        const isPermanent = attempt >= row.maxAttempts;
        const delayIndex = Math.min(attempt - 1, RETRY_DELAYS_MS.length - 1);
        const nextRetry = isPermanent ? null : new Date(Date.now() + RETRY_DELAYS_MS[delayIndex]);

        await db
          .updateTable('dead_letter_events' as never)
          .set({
            attempts: attempt,
            status: isPermanent ? 'permanently_failed' : 'pending',
            error_message: retryError instanceof Error ? retryError.message : String(retryError),
            error_stack: retryError instanceof Error ? retryError.stack : null,
            next_retry_at: nextRetry?.toISOString() ?? null,
            updated_at: new Date().toISOString(),
          } as never)
          .where('id' as never, '=', row.id as never)
          .execute();

        if (isPermanent) {
          logger.error(
            { id: row.id, eventType: row.eventType, attempts: attempt },
            'DLQ event permanently failed'
          );
        }
      }
    }

    logger.info({ retried, total: rows.length }, 'DLQ retry batch completed');
    return retried;
  },

  async markPermanentlyFailed(id: string): Promise<void> {
    await db
      .updateTable('dead_letter_events' as never)
      .set({
        status: 'permanently_failed',
        next_retry_at: null,
        updated_at: new Date().toISOString(),
      } as never)
      .where('id' as never, '=', id as never)
      .execute();
  },

  async retryEvent(id: string): Promise<boolean> {
    const rows = (await db
      .selectFrom('dead_letter_events' as never)
      .selectAll()
      .where('id' as never, '=', id as never)
      .execute()) as Array<{
      id: string;
      eventType: string;
      payload: unknown;
    }>;

    const row = rows[0];
    if (!row) return false;

    try {
      const payload = typeof row.payload === 'string' ? JSON.parse(row.payload) : row.payload;
      await eventBus.publish(row.eventType, payload);

      await db
        .deleteFrom('dead_letter_events' as never)
        .where('id' as never, '=', id as never)
        .execute();

      logger.info({ id, eventType: row.eventType }, 'DLQ event manually retried successfully');
      return true;
    } catch (error) {
      await db
        .updateTable('dead_letter_events' as never)
        .set({
          error_message: error instanceof Error ? error.message : String(error),
          error_stack: error instanceof Error ? error.stack : null,
          updated_at: new Date().toISOString(),
        } as never)
        .where('id' as never, '=', id as never)
        .execute();

      logger.error({ err: error, id }, 'DLQ manual retry failed');
      return false;
    }
  },

  async getDeadLetterEvents(filters: DLQFilters = {}) {
    const { status, eventType, organizationId, page = 1, limit = 20 } = filters;
    const offset = (page - 1) * limit;

    let query = db.selectFrom('dead_letter_events' as never).selectAll();

    if (status) {
      query = query.where('status' as never, '=', status as never);
    }
    if (eventType) {
      query = query.where('event_type' as never, '=', eventType as never);
    }
    if (organizationId) {
      query = query.where('organization_id' as never, '=', organizationId as never);
    }

    let countQuery = db
      .selectFrom('dead_letter_events' as never)
      .select((eb: any) => eb.fn.countAll().as('count'));

    if (status) {
      countQuery = countQuery.where('status' as never, '=', status as never);
    }
    if (eventType) {
      countQuery = countQuery.where('event_type' as never, '=', eventType as never);
    }
    if (organizationId) {
      countQuery = countQuery.where('organization_id' as never, '=', organizationId as never);
    }

    const [data, countResult] = await Promise.all([
      query
        .orderBy('created_at' as never, 'desc')
        .limit(limit)
        .offset(offset)
        .execute(),
      countQuery.executeTakeFirst() as Promise<{ count: string } | undefined>,
    ]);

    const total = Number(countResult?.count ?? 0);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },
};
