import { logger } from '../observability/logger.js';

type EventHandler<T = any> = (payload: T) => Promise<void> | void;

class EventBus {
  private handlers = new Map<string, EventHandler[]>();

  subscribe<T = any>(event: string, handler: EventHandler<T>): void {
    if (!this.handlers.has(event)) {
      this.handlers.set(event, []);
    }
    this.handlers.get(event)!.push(handler);
    logger.debug({ event }, 'Event handler registered');
  }

  async publish<T = any>(event: string, payload: T): Promise<void> {
    const handlers = this.handlers.get(event) || [];

    if (handlers.length === 0) {
      logger.debug({ event }, 'No handlers for event');
      return;
    }

    logger.debug({ event, handlerCount: handlers.length }, 'Publishing event');

    await Promise.allSettled(
      handlers.map(async (handler) => {
        try {
          await handler(payload);
        } catch (error) {
          logger.error({ error, event, payload }, 'Event handler failed');
        }
      })
    );
  }

  unsubscribe(event: string, handler: EventHandler): void {
    const handlers = this.handlers.get(event) || [];
    const index = handlers.indexOf(handler);
    if (index > -1) {
      handlers.splice(index, 1);
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const eventBus = new EventBus();
