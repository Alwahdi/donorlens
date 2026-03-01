import pg from 'pg';
import { env } from '../env.js';
import { logger } from '../observability/logger.js';

const { Pool } = pg;

const SLOW_QUERY_THRESHOLD_MS = 5000;

export const pool = new Pool({
  connectionString: env.DATABASE_URL,
  max: parseInt(process.env.DB_POOL_MAX ?? '20', 10),
  idleTimeoutMillis: parseInt(process.env.DB_IDLE_TIMEOUT ?? '30000', 10),
  connectionTimeoutMillis: parseInt(process.env.DB_CONNECT_TIMEOUT ?? '5000', 10),
  statement_timeout: parseInt(process.env.DB_STATEMENT_TIMEOUT ?? '30000', 10),
  ssl: env.DATABASE_SSL === 'false' || env.DATABASE_SSL === '0'
    ? false
    : { rejectUnauthorized: env.DATABASE_SSL_VERIFY !== 'false' },
});

let consecutiveErrors = 0;
const MAX_CONSECUTIVE_ERRORS = 5;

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

export function getPoolStats() {
  return {
    totalCount: pool.totalCount,
    idleCount: pool.idleCount,
    waitingCount: pool.waitingCount,
    consecutiveErrors,
    healthy: consecutiveErrors < MAX_CONSECUTIVE_ERRORS,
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
    logger.error({ text: text.substring(0, 200), err: error }, 'Query error');
    throw error;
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
  logger.info('Database connection pool draining...');
  await pool.end();
  logger.info('Database connection pool closed');
}
