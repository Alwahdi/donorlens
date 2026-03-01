import { db } from './kysely.js';

/**
 * Database utilities for common operations
 */

/**
 * Health check - verify database connection
 */
export async function checkDatabaseHealth(): Promise<{
  healthy: boolean;
  latency: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    await db.selectFrom('organizations').select('id').limit(1).execute();
    return {
      healthy: true,
      latency: Date.now() - start,
    };
  } catch (error: any) {
    return {
      healthy: false,
      latency: Date.now() - start,
      error: error.message,
    };
  }
}

/**
 * Get database statistics
 */
export async function getDatabaseStats() {
  const tables = ['organizations', 'users', 'contacts', 'campaigns', 'donations', 'audit_logs'];

  const stats = await Promise.all(
    tables.map(async (table) => {
      const result = await db
        .selectFrom(table as any)
        .select((eb) => eb.fn.count<number>('id').as('count'))
        .executeTakeFirst();

      return {
        table,
        count: Number(result?.count || 0),
      };
    })
  );

  return stats;
}

/**
 * Clean up old audit logs (keep last 90 days)
 */
export async function cleanupOldAuditLogs(daysToKeep = 90): Promise<number> {
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

  const result = await db
    .deleteFrom('audit_logs')
    .where('created_at', '<', cutoffDate)
    .executeTakeFirst();

  return Number(result.numDeletedRows || 0);
}

/**
 * Clean up expired sessions
 */
export async function cleanupExpiredSessions(): Promise<number> {
  const result = await db
    .deleteFrom('sessions')
    .where('expires_at', '<', new Date())
    .executeTakeFirst();

  return Number(result.numDeletedRows || 0);
}

/**
 * Vacuum analyze (optimize database - run periodically)
 */
export async function optimizeDatabase(): Promise<void> {
  // Note: VACUUM cannot run inside a transaction
  await db.executeQuery({
    sql: 'VACUUM ANALYZE',
    parameters: [],
    query: { sql: 'VACUUM ANALYZE', parameters: [] } as any,
    queryId: Symbol(),
  } as any);
}

/**
 * Generate unique slug from name
 */
export function generateSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

/**
 * Generate receipt number
 */
export function generateReceiptNumber(prefix = 'REC'): string {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
}

/**
 * Format currency amount
 */
export function formatCurrency(amount: number, currency = 'USD'): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency,
  }).format(amount);
}

/**
 * Calculate date range for reports
 */
export function getDateRange(range: 'today' | 'week' | 'month' | 'quarter' | 'year' | 'all'): {
  startDate: Date | null;
  endDate: Date;
} {
  const now = new Date();
  const endDate = now;
  let startDate: Date | null = new Date();

  switch (range) {
    case 'today':
      startDate.setHours(0, 0, 0, 0);
      break;
    case 'week':
      startDate.setDate(now.getDate() - 7);
      break;
    case 'month':
      startDate.setMonth(now.getMonth() - 1);
      break;
    case 'quarter':
      startDate.setMonth(now.getMonth() - 3);
      break;
    case 'year':
      startDate.setFullYear(now.getFullYear() - 1);
      break;
    case 'all':
      startDate = null;
      break;
  }

  return { startDate, endDate };
}
