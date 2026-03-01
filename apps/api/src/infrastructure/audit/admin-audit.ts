import { pool } from '../database/client.js';
import type { FastifyRequest } from 'fastify';

interface AdminAuditEntry {
  adminUserId: string;
  action: string;
  targetType: 'organization' | 'user' | 'verification' | 'system';
  targetId?: string;
  details?: Record<string, unknown>;
  request?: FastifyRequest;
}

export async function logAdminAction(entry: AdminAuditEntry): Promise<void> {
  const ipAddress = entry.request?.ip ?? null;
  const userAgent = entry.request?.headers['user-agent'] ?? null;

  await pool.query(
    `INSERT INTO admin_audit_logs (admin_user_id, action, target_type, target_id, details, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [
      entry.adminUserId,
      entry.action,
      entry.targetType,
      entry.targetId ?? null,
      JSON.stringify(entry.details ?? {}),
      ipAddress,
      userAgent,
    ]
  );
}
