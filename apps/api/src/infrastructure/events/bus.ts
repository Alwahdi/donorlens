import { logger } from '../observability/logger.js';

type EventHandler<T = any> = (payload: T) => Promise<void> | void;
type DLQCallback = (
  eventType: string,
  payload: unknown,
  error: unknown,
  orgId?: string
) => Promise<void>;

interface HandlerRegistration<T = any> {
  handler: EventHandler<T>;
  retries: number;
}

interface DeadLetterEntry {
  event: string;
  payload: unknown;
  error: string;
  failedAt: string;
  attempts: number;
}

const DEFAULT_RETRIES = 2;
const RETRY_DELAY_MS = 500;
const DLQ_MAX_SIZE = 1000;

class EventBus {
  private handlers = new Map<string, HandlerRegistration[]>();
  private deadLetterQueue: DeadLetterEntry[] = [];
  private dlqCallback: DLQCallback | null = null;

  /** Register a persistent DLQ callback (called when handler exhausts retries) */
  onDeadLetter(callback: DLQCallback): void {
    this.dlqCallback = callback;
  }

  subscribe<T = any>(event: string, handler: EventHandler<T>, retries = DEFAULT_RETRIES): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push({ handler, retries });
    logger.debug({ event }, 'Event handler registered');
  }

  async publish<T = any>(event: string, payload: T): Promise<void> {
    const registrations = this.handlers.get(event) || [];

    if (registrations.length === 0) {
      logger.debug({ event }, 'No handlers for event');
      return;
    }

    logger.debug({ event, handlerCount: registrations.length }, 'Publishing event');

    await Promise.allSettled(
      registrations.map(async (reg) => {
        await this.executeWithRetry(event, payload, reg);
      })
    );
  }

  private async executeWithRetry<T>(
    event: string,
    payload: T,
    reg: HandlerRegistration<T>
  ): Promise<void> {
    let lastError: unknown;

    for (let attempt = 0; attempt <= reg.retries; attempt++) {
      try {
        await reg.handler(payload);
        return;
      } catch (error) {
        lastError = error;
        if (attempt < reg.retries) {
          const delay = RETRY_DELAY_MS * Math.pow(2, attempt);
          logger.warn(
            { event, attempt: attempt + 1, maxRetries: reg.retries },
            'Event handler failed, retrying'
          );
          await new Promise((r) => setTimeout(r, delay));
        }
      }
    }

    logger.error({ err: lastError, event }, 'Event handler exhausted retries, sending to DLQ');
    this.addToDeadLetterQueue(event, payload, lastError);
  }

  private addToDeadLetterQueue(event: string, payload: unknown, error: unknown): void {
    if (this.deadLetterQueue.length >= DLQ_MAX_SIZE) {
      this.deadLetterQueue.shift();
    }
    this.deadLetterQueue.push({
      event,
      payload,
      error: error instanceof Error ? error.message : String(error),
      failedAt: new Date().toISOString(),
      attempts: DEFAULT_RETRIES + 1,
    });

    // Persist to database DLQ (fire-and-forget)
    if (this.dlqCallback) {
      const orgId = (payload as any)?.organizationId ?? (payload as any)?.organization_id;
      this.dlqCallback(event, payload, error, orgId).catch((err) => {
        logger.error({ err, event }, 'Failed to persist event to database DLQ');
      });
    }
  }

  get dlq(): readonly DeadLetterEntry[] {
    return this.deadLetterQueue;
  }

  drainDlq(): DeadLetterEntry[] {
    const entries = [...this.deadLetterQueue];
    this.deadLetterQueue = [];
    return entries;
  }

  unsubscribe(event: string, handler: EventHandler): void {
    const registrations = this.handlers.get(event) || [];
    const index = registrations.findIndex((r) => r.handler === handler);
    if (index > -1) {
      registrations.splice(index, 1);
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const eventBus = new EventBus();
