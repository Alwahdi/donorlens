import pg from 'pg';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const { Pool } = pg;

const SLOW_QUERY_THRESHOLD_MS = 5000;
const RECOVERY_CHECK_INTERVAL_MS = 30_000;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: parseInt(env.DB_POOL_MAX ?? '50', 10),
  idleTimeoutMillis: parseInt(env.DB_IDLE_TIMEOUT ?? '30000', 10),
  connectionTimeoutMillis: parseInt(env.DB_CONNECT_TIMEOUT ?? '5000', 10),
  statement_timeout: parseInt(env.DB_STATEMENT_TIMEOUT ?? '30000', 10),
  ssl:
    env.DATABASE_SSL === 'false' || env.DATABASE_SSL === '0'
      ? false
      : { rejectUnauthorized: env.DATABASE_SSL_VERIFY !== 'false' },
});

let consecutiveErrors = 0;
const MAX_CONSECUTIVE_ERRORS = 5;
let recoveryInterval: ReturnType<typeof setInterval> | null = null;

function startRecoveryCheck() {
  if (recoveryInterval) return;
  recoveryInterval = setInterval(async () => {
    try {
      const client = await pool.connect();
      try {
        await client.query('SELECT 1');
        consecutiveErrors = 0;
        logger.info('Database pool: recovered from degraded state');
        stopRecoveryCheck();
      } finally {
        client.release();
      }
    } catch (err) {
      logger.warn({ err }, 'Database pool: recovery check failed');
    }
  }, RECOVERY_CHECK_INTERVAL_MS);
  recoveryInterval.unref();
}

function stopRecoveryCheck() {
  if (recoveryInterval) {
    clearInterval(recoveryInterval);
    recoveryInterval = null;
  }
}

pool.on('connect', () => {
  consecutiveErrors = 0;
  logger.debug('Database pool: new connection established');
});

pool.on('error', (err) => {
  consecutiveErrors++;
  logger.error({ err, consecutiveErrors }, 'Unexpected database pool error');
  if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
    logger.fatal(
      { consecutiveErrors },
      'Database pool: too many consecutive errors — entering degraded state'
    );
    startRecoveryCheck();
  }
});

pool.on('remove', () => {
  logger.debug(
    {
      totalCount: pool.totalCount,
      idleCount: pool.idleCount,
      waitingCount: pool.waitingCount,
    },
    'Database pool: connection removed'
  );
});

export function isDegraded(): boolean {
  return consecutiveErrors >= MAX_CONSECUTIVE_ERRORS;
}

export function getPoolStats() {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    consecutiveErrors,
    healthy: !isDegraded(),
  };
}

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<pg.QueryResult<T>> {
  const start = Date.now();
  try {
    const result = await pool.query<T>(text, params);
    const duration = Date.now() - start;
    consecutiveErrors = 0;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      logger.warn(
        { text: text.substring(0, 200), duration, rows: result.rowCount },
        'Slow query detected'
      );
    } else {
      logger.debug(
        { text: text.substring(0, 100), duration, rows: result.rowCount },
        'Query executed'
      );
    }
    return result;
  } catch (error) {
    consecutiveErrors++;
    if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
      startRecoveryCheck();
    }
    logger.error({ text: text.substring(0, 200), err: error }, 'Query error');
    throw error;
  }
}

export async function queryWithTimeout<T extends pg.QueryResultRow = any>(
  text: string,
  params?: any[],
  timeoutMs: number = 10000
): Promise<pg.QueryResult<T>> {
  const client = await pool.connect();
  const start = Date.now();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL statement_timeout = ${timeoutMs}`);
    const result = await client.query<T>(text, params);
    await client.query('COMMIT');
    const duration = Date.now() - start;
    consecutiveErrors = 0;
    if (duration > SLOW_QUERY_THRESHOLD_MS) {
      logger.warn(
        { text: text.substring(0, 200), duration, rows: result.rowCount, timeoutMs },
        'Slow query detected (with timeout)'
      );
    }
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    consecutiveErrors++;
    if (consecutiveErrors >= MAX_CONSECUTIVE_ERRORS) {
      startRecoveryCheck();
    }
    logger.error(
      { text: text.substring(0, 200), err: error, timeoutMs },
      'Query with timeout error'
    );
    throw error;
  } finally {
    client.release();
  }
}

export async function warmPool(count: number = 5): Promise<void> {
  const clients: pg.PoolClient[] = [];
  try {
    for (let i = 0; i < count; i++) {
      clients.push(await pool.connect());
    }
    logger.info({ count, totalCount: pool.totalCount }, 'Database pool: warmed');
  } finally {
    for (const client of clients) {
      client.release();
    }
  }
}

export async function transaction<T>(callback: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function closeDatabase(): Promise<void> {
  stopRecoveryCheck();
  logger.info('Database connection pool draining...');
  await pool.end();
  logger.info('Database connection pool closed');
}
