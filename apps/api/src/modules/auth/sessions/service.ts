/**
 * Session Management Service
 *
 * Tracks user sessions with device fingerprinting and location data.
 */

import type { DatabaseConnection } from '../../../infrastructure/database/client-adapter.js';
import { createServiceLogger } from '../../../infrastructure/observability/index.js';
import { NotFoundError } from '../../../infrastructure/errors/index.js';

const logger = createServiceLogger('sessions');

// =============================================================================
// Types
// =============================================================================

export interface Session {
  id: string;
  userId: string;
  token: string;
  deviceFingerprint?: string;
  deviceName?: string;
  ipAddress?: string;
  location?: string;
  userAgent?: string;
  createdAt: Date;
  lastActivityAt: Date;
  expiresAt: Date;
}

export interface CreateSessionData {
  userId: string;
  token: string;
  deviceFingerprint?: string;
  deviceName?: string;
  ipAddress?: string;
  userAgent?: string;
  expiresInSeconds: number;
}

// =============================================================================
// Session Service
// =============================================================================

export class SessionService {
  private readonly db: DatabaseConnection;

  constructor(db: DatabaseConnection) {
    this.db = db;
  }

  // ===========================================================================
  // Session Creation
  // ===========================================================================

  async createSession(data: CreateSessionData): Promise<Session> {
    const expiresAt = new Date();
    expiresAt.setSeconds(expiresAt.getSeconds() + data.expiresInSeconds);

    const location = data.ipAddress ? await this.getLocationFromIP(data.ipAddress) : null;

    const result = await this.db.query<Session>(
      `INSERT INTO user_sessions (user_id, token, device_fingerprint, device_name, ip_address, location, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [
        data.userId,
        data.token,
        data.deviceFingerprint,
        data.deviceName,
        data.ipAddress,
        location,
        data.userAgent,
        expiresAt,
      ]
    );

    const session = this.mapSession(result.rows[0]);
    logger.info({ userId: data.userId, sessionId: session.id }, 'Session created');
    return session;
  }

  // ===========================================================================
  // Session Retrieval
  // ===========================================================================

  async getActiveSessions(userId: string): Promise<Session[]> {
    const result = await this.db.query<Session>(
      `SELECT * FROM user_sessions
       WHERE user_id = $1 AND expires_at > NOW()
       ORDER BY last_activity_at DESC`,
      [userId]
    );

    return result.rows.map((r) => this.mapSession(r));
  }

  async getSessionByToken(token: string): Promise<Session | null> {
    const result = await this.db.query<Session>(
      `SELECT * FROM user_sessions
       WHERE token = $1 AND expires_at > NOW()
       LIMIT 1`,
      [token]
    );

    return result.rows[0] ? this.mapSession(result.rows[0]) : null;
  }

  // ===========================================================================
  // Session Updates
  // ===========================================================================

  async updateLastActivity(sessionId: string): Promise<void> {
    await this.db.query(
      `UPDATE user_sessions
       SET last_activity_at = NOW()
       WHERE id = $1`,
      [sessionId]
    );
  }

  // ===========================================================================
  // Session Revocation
  // ===========================================================================

  async revokeSession(sessionId: string, userId: string): Promise<boolean> {
    const result = await this.db.query(
      `DELETE FROM user_sessions
       WHERE id = $1 AND user_id = $2`,
      [sessionId, userId]
    );

    if (result.rowCount > 0) {
      logger.info({ userId, sessionId }, 'Session revoked');
      return true;
    }

    return false;
  }

  async revokeAllOtherSessions(userId: string, currentSessionId: string): Promise<number> {
    const result = await this.db.query(
      `DELETE FROM user_sessions
       WHERE user_id = $1 AND id != $2`,
      [userId, currentSessionId]
    );

    const count = result.rowCount;
    logger.info({ userId, count }, 'Other sessions revoked');
    return count;
  }

  async revokeAllSessions(userId: string): Promise<number> {
    const result = await this.db.query(
      `DELETE FROM user_sessions
       WHERE user_id = $1`,
      [userId]
    );

    const count = result.rowCount;
    logger.info({ userId, count }, 'All sessions revoked');
    return count;
  }

  // ===========================================================================
  // Cleanup
  // ===========================================================================

  async cleanupExpiredSessions(): Promise<number> {
    const result = await this.db.query(
      `DELETE FROM user_sessions
       WHERE expires_at < NOW()`
    );

    const count = result.rowCount;
    if (count > 0) {
      logger.info({ count }, 'Expired sessions cleaned up');
    }
    return count;
  }

  // ===========================================================================
  // Private Helpers
  // ===========================================================================

  private mapSession(row: any): Session {
    return {
      id: row.id,
      userId: row.user_id ?? row.userId,
      token: row.token,
      deviceFingerprint: row.device_fingerprint ?? row.deviceFingerprint,
      deviceName: row.device_name ?? row.deviceName,
      ipAddress: row.ip_address ?? row.ipAddress,
      location: row.location,
      userAgent: row.user_agent ?? row.userAgent,
      createdAt: row.created_at
        ? new Date(row.created_at)
        : row.createdAt
          ? new Date(row.createdAt)
          : new Date(),
      lastActivityAt: row.last_activity_at
        ? new Date(row.last_activity_at)
        : row.lastActivityAt
          ? new Date(row.lastActivityAt)
          : new Date(),
      expiresAt: row.expires_at
        ? new Date(row.expires_at)
        : row.expiresAt
          ? new Date(row.expiresAt)
          : new Date(),
    };
  }

  private async getLocationFromIP(ipAddress: string): Promise<string | null> {
    // Placeholder for IP geolocation service integration
    // In production, integrate with services like:
    // - MaxMind GeoIP2
    // - ipapi.co
    // - ip-api.com

    // For now, return null or basic info
    if (ipAddress.startsWith('127.') || ipAddress === '::1') {
      return 'Local';
    }

    return null;
  }
}

// =============================================================================
// Factory
// =============================================================================

export function createSessionService(db: DatabaseConnection): SessionService {
  return new SessionService(db);
}
