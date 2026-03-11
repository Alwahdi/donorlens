/**
 * Standalone Worker Process
 *
 * Runs background job workers and event handlers WITHOUT starting the HTTP server.
 * Use this to scale workers independently from the API server.
 *
 * Usage: node dist/worker.js
 */

import { logger } from './infrastructure/observability/index.js';
import { closeDatabase } from './infrastructure/database/client.js';
import { initializeEventHandlers, initializeJobWorkers } from './infrastructure/startup.js';
import { initSentry, Sentry } from './infrastructure/observability/sentry.js';
import { shutdownTracing } from './infrastructure/observability/tracing.js';

await initSentry();

logger.info('Starting worker process...');

await initializeEventHandlers();
await initializeJobWorkers();

logger.info('Worker process running — processing background jobs');

// Initialize Redis for event handlers that need it
let redis: any = null;
if (process.env.REDIS_URL) {
  try {
    const Redis = (await import('ioredis')).default;
    redis = new Redis(process.env.REDIS_URL);
    logger.info('Worker Redis connected');
    redis.on('error', (err: Error) => {
      logger.warn({ err }, 'Worker Redis error');
    });
  } catch {
    logger.warn('Worker Redis not available');
  }
}

let isShuttingDown = false;

const shutdown = async (signal: string) => {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, 'Worker shutdown signal received...');

  const forceExitTimer = setTimeout(() => {
    logger.fatal('Worker graceful shutdown timed out, forcing exit');
    process.exit(1);
  }, 30_000);
  forceExitTimer.unref();

  try {
    await closeDatabase();
    if (redis) {
      await redis.quit().catch(() => redis.disconnect());
    }
    await shutdownTracing();
    logger.info('Worker shutdown complete');
    clearTimeout(forceExitTimer);
    process.exit(0);
  } catch (err) {
    logger.error({ err }, 'Error during worker shutdown');
    clearTimeout(forceExitTimer);
    process.exit(1);
  }
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  Sentry.captureException(reason);
  logger.fatal({ reason }, 'Worker unhandled promise rejection');
  shutdown('unhandledRejection');
});

process.on('uncaughtException', (err) => {
  Sentry.captureException(err);
  logger.fatal({ err }, 'Worker uncaught exception');
  shutdown('uncaughtException');
});
