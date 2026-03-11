import { pool } from '../../infrastructure/database/client.js';
import { randomUUID } from 'crypto';

export interface ActiveSession {
  id: string;
  userId: string;
  organizationId: string;
  deviceType: string | null;
  browser: string | null;
  os: string | null;
  ipAddress: string | null;
  country: string | null;
  city: string | null;
  lastActiveAt: Date;
  createdAt: Date;
  expiresAt: Date;
}

function parseUserAgent(ua: string) {
  const mobile = /Mobile|Android|iPhone/i.test(ua);
  const tablet = /iPad|Tablet/i.test(ua);
  const browser = ua.match(/(Chrome|Firefox|Safari|Edge|Opera)\/[\d.]+/)?.[1] || 'Unknown';
  const os = ua.match(/(Windows|Mac OS X|Linux|Android|iOS)[\s/]*([\d._]*)/)?.[1] || 'Unknown';
  return { deviceType: tablet ? 'tablet' : mobile ? 'mobile' : 'desktop', browser, os };
}

export async function trackSession(
  userId: string,
  organizationId: string,
  ip: string,
  userAgent: string
): Promise<ActiveSession> {
  const { deviceType, browser, os } = parseUserAgent(userAgent || '');
  const id = randomUUID();

  const result = await pool.query(
    `INSERT INTO active_sessions (id, user_id, organization_id, device_type, browser, os, ip_address, last_active_at, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW(), NOW() + INTERVAL '30 days')
     RETURNING *`,
    [id, userId, organizationId, deviceType, browser, os, ip]
  );

  return mapRow(result.rows[0]);
}

export async function listSessions(
  userId: string,
  organizationId: string
): Promise<ActiveSession[]> {
  const result = await pool.query(
    `SELECT * FROM active_sessions
     WHERE user_id = $1 AND organization_id = $2 AND expires_at > NOW()
     ORDER BY last_active_at DESC`,
    [userId, organizationId]
  );
  return result.rows.map(mapRow);
}

export async function revokeSession(
  userId: string,
  organizationId: string,
  sessionId: string
): Promise<boolean> {
  const result = await pool.query(
    `DELETE FROM active_sessions WHERE id = $1 AND user_id = $2 AND organization_id = $3`,
    [sessionId, userId, organizationId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function revokeOtherSessions(
  userId: string,
  organizationId: string,
  currentSessionId: string
): Promise<number> {
  const result = await pool.query(
    `DELETE FROM active_sessions WHERE user_id = $1 AND organization_id = $2 AND id != $3`,
    [userId, organizationId, currentSessionId]
  );
  return result.rowCount ?? 0;
}

export async function cleanupExpired(): Promise<number> {
  const result = await pool.query(`DELETE FROM active_sessions WHERE expires_at <= NOW()`);
  return result.rowCount ?? 0;
}

function mapRow(row: any): ActiveSession {
  return {
    id: row.id,
    userId: row.user_id,
    organizationId: row.organization_id,
    deviceType: row.device_type,
    browser: row.browser,
    os: row.os,
    ipAddress: row.ip_address,
    country: row.country,
    city: row.city,
    lastActiveAt: row.last_active_at,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}
