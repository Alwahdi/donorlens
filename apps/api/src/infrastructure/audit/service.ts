/**
 * Audit Logging Service
 *
 * Track all write operations for:
 * - Compliance (SOC2, GDPR, HIPAA)
 * - Security forensics
 * - Debugging
 */

import { randomUUID } from 'crypto';
import { db } from '../database/kysely.js';
import { logger } from '../observability/logger.js';
import type { FastifyRequest } from 'fastify';

export type AuditAction = 'create' | 'update' | 'delete' | 'read';

export interface AuditLogEntry {
  organizationId: string;
  userId?: string;
  action: AuditAction;
  resourceType: string;
  resourceId?: string;
  changes?: {
    before?: Record<string, unknown>;
    after?: Record<string, unknown>;
  };
  ipAddress?: string;
  userAgent?: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
}

export interface AuditLogFilters {
  organizationId: string;
  userId?: string;
  resourceType?: string;
  resourceId?: string;
  action?: AuditAction;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export class AuditService {
  /**
   * Log an audit entry
   */
  async log(entry: AuditLogEntry): Promise<void> {
    try {
      await db
        .insertInto('audit_logs')
        .values({
          id: randomUUID(),
          organization_id: entry.organizationId,
          user_id: entry.userId,
          action: entry.action,
          entity_type: entry.resourceType,
          entity_id: entry.resourceId,
          changes: (entry.changes ? entry.changes : null) as any,
          ip_address: entry.ipAddress,
          user_agent: entry.userAgent,
          created_at: new Date(),
        })
        .execute();

      logger.debug(
        {
          organizationId: entry.organizationId,
          action: entry.action,
          resourceType: entry.resourceType,
          resourceId: entry.resourceId,
        },
        'Audit log entry created'
      );
    } catch (error) {
      // Never fail the main operation due to audit logging
      logger.error({ error, entry }, 'Failed to create audit log entry');
    }
  }

  /**
   * Log from Fastify request context
   */
  async logFromRequest(
    request: FastifyRequest,
    entry: Omit<AuditLogEntry, 'ipAddress' | 'userAgent' | 'requestId'>
  ): Promise<void> {
    await this.log({
      ...entry,
      ipAddress: request.ip,
      userAgent: request.headers['user-agent'],
      requestId: (request as any).id || (request as any).context?.requestId,
    });
  }

  /**
   * Query audit logs
   */
  async query(filters: AuditLogFilters): Promise<any[]> {
    let query = db
      .selectFrom('audit_logs')
      .where('organization_id', '=', filters.organizationId)
      .selectAll()
      .orderBy('created_at', 'desc');

    // Apply filters
    if (filters.userId) {
      query = query.where('user_id', '=', filters.userId);
    }

    if (filters.resourceType) {
      query = query.where('entity_type', '=', filters.resourceType);
    }

    if (filters.resourceId) {
      query = query.where('entity_id', '=', filters.resourceId);
    }

    if (filters.action) {
      query = query.where('action', '=', filters.action);
    }

    if (filters.startDate) {
      query = query.where('created_at', '>=', filters.startDate);
    }

    if (filters.endDate) {
      query = query.where('created_at', '<=', filters.endDate);
    }

    // Pagination
    if (filters.limit) {
      query = query.limit(filters.limit);
    }

    if (filters.offset) {
      query = query.offset(filters.offset);
    }

    return query.execute();
  }

  /**
   * Get audit trail for a specific resource
   */
  async getResourceHistory(
    organizationId: string,
    resourceType: string,
    resourceId: string,
    limit = 50
  ): Promise<any[]> {
    return this.query({
      organizationId,
      resourceType,
      resourceId,
      limit,
    });
  }

  /**
   * Get user activity
   */
  async getUserActivity(
    organizationId: string,
    userId: string,
    startDate?: Date,
    endDate?: Date,
    limit = 100
  ): Promise<any[]> {
    return this.query({
      organizationId,
      userId,
      startDate,
      endDate,
      limit,
    });
  }

  /**
   * Get organization activity summary
   */
  async getActivitySummary(
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<{
    totalActions: number;
    actionBreakdown: Record<AuditAction, number>;
    resourceBreakdown: Record<string, number>;
    topUsers: Array<{ userId: string; actionCount: number }>;
  }> {
    // Total actions
    const totalResult = await db
      .selectFrom('audit_logs')
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .select((eb) => eb.fn.countAll().as('count'))
      .executeTakeFirst();

    const totalActions = Number(totalResult?.count || 0);

    // Action breakdown
    const actionResults = await db
      .selectFrom('audit_logs')
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .groupBy('action')
      .select(['action', (eb) => eb.fn.countAll().as('count')])
      .execute();

    const actionBreakdown = actionResults.reduce(
      (acc, row) => {
        acc[row.action as AuditAction] = Number(row.count);
        return acc;
      },
      {} as Record<AuditAction, number>
    );

    // Resource breakdown
    const resourceResults = await db
      .selectFrom('audit_logs')
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .groupBy('entity_type')
      .select(['entity_type', (eb) => eb.fn.countAll().as('count')])
      .execute();

    const resourceBreakdown = resourceResults.reduce(
      (acc, row) => {
        acc[row.entity_type] = Number(row.count);
        return acc;
      },
      {} as Record<string, number>
    );

    // Top users
    const topUsersResults = await db
      .selectFrom('audit_logs')
      .where('organization_id', '=', organizationId)
      .where('created_at', '>=', startDate)
      .where('created_at', '<=', endDate)
      .where('user_id', 'is not', null)
      .groupBy('user_id')
      .select(['user_id', (eb) => eb.fn.countAll().as('count')])
      .orderBy('count', 'desc')
      .limit(10)
      .execute();

    const topUsers = topUsersResults.map((row) => ({
      userId: row.user_id!,
      actionCount: Number(row.count),
    }));

    return {
      totalActions,
      actionBreakdown,
      resourceBreakdown,
      topUsers,
    };
  }

  /**
   * Delete old audit logs (data retention policy)
   */
  async deleteOldLogs(retentionDays = 365, triggeredBy?: string): Promise<number> {
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - retentionDays);

    const result = await db
      .deleteFrom('audit_logs')
      .where('created_at', '<', cutoffDate)
      .executeTakeFirst();

    const deletedCount = Number(result.numDeletedRows || 0);

    logger.info({ deletedCount, retentionDays, cutoffDate }, 'Deleted old audit logs');

    // Self-audit the deletion for compliance tracking
    if (deletedCount > 0) {
      await this.log({
        organizationId: 'system',
        userId: triggeredBy ?? 'system',
        action: 'delete',
        resourceType: 'audit_log_retention',
        metadata: { deletedCount, retentionDays, cutoffDate: cutoffDate.toISOString() },
      });
    }

    return deletedCount;
  }
}

// Singleton export
export const auditLog = new AuditService();
