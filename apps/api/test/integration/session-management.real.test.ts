/**
 * Integration Test: Session Management
 *
 * Tests session tracking and revocation:
 * 1. Create session with device info
 * 2. List active sessions
 * 3. Revoke specific session
 * 4. Revoke all other sessions
 * 5. Revoke all sessions
 * 6. Cleanup expired sessions
 *
 * Run with: pnpm test test/integration/session-management.test.ts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { pool } from '../../src/infrastructure/database/client.js';
import { seedOrganization, seedUser, truncateAllTables } from '../helpers/database.helper.js';
import { dbClient } from '../../src/infrastructure/database/client-adapter.js';
import { createSessionService } from '../../src/modules/auth/sessions/service.js';

describe('Integration: Session Management', () => {
  let sessionService: ReturnType<typeof createSessionService>;
  let userId: string;

  beforeEach(async () => {
    await truncateAllTables();

    sessionService = createSessionService(dbClient);

    const org = await seedOrganization();
    const user = await seedUser(org.id);
    userId = user.id;
  });

  afterEach(async () => {
    await truncateAllTables();
  });

  // ===========================================================================
  // Test 1: Create Session
  // ===========================================================================

  describe('Create Session', () => {
    it('should create session with device info', async () => {
      const token = `token-${Date.now()}`;
      const session = await sessionService.createSession({
        userId,
        token,
        deviceFingerprint: 'fp-12345',
        deviceName: 'Chrome on MacOS',
        ipAddress: '192.168.1.1',
        userAgent: 'Mozilla/5.0...',
        expiresInSeconds: 3600,
      });

      expect(session.id).toBeTruthy();
      expect(session.userId).toBe(userId);
      expect(session.token).toBe(token);
      expect(session.deviceFingerprint).toBe('fp-12345');
      expect(session.deviceName).toBe('Chrome on MacOS');
      expect(session.ipAddress).toBe('192.168.1.1');
      expect(session.userAgent).toBe('Mozilla/5.0...');
      expect(session.createdAt).toBeTruthy();
      expect(session.expiresAt).toBeTruthy();
    });

    it('should set expiration time correctly', async () => {
      const token = `token-${Date.now()}`;
      const expiresInSeconds = 3600;
      const beforeCreate = Date.now();

      const session = await sessionService.createSession({
        userId,
        token,
        expiresInSeconds,
      });

      const afterCreate = Date.now();
      const expectedExpiry = beforeCreate + expiresInSeconds * 1000;
      const actualExpiry = session.expiresAt.getTime();

      expect(actualExpiry).toBeGreaterThanOrEqual(expectedExpiry);
      expect(actualExpiry).toBeLessThanOrEqual(expectedExpiry + 1000);
    });

    it('should detect local IP address', async () => {
      const token = `token-${Date.now()}`;
      const session = await sessionService.createSession({
        userId,
        token,
        ipAddress: '127.0.0.1',
        expiresInSeconds: 3600,
      });

      expect(session.location).toBe('Local');
    });
  });

  // ===========================================================================
  // Test 2: Get Active Sessions
  // ===========================================================================

  describe('Get Active Sessions', () => {
    it('should return all active sessions for user', async () => {
      await sessionService.createSession({
        userId,
        token: 'token-1',
        deviceName: 'Chrome',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-2',
        deviceName: 'Firefox',
        expiresInSeconds: 3600,
      });

      const sessions = await sessionService.getActiveSessions(userId);

      expect(sessions).toHaveLength(2);
      expect(sessions[0].deviceName).toBeTruthy();
      expect(sessions[1].deviceName).toBeTruthy();
    });

    it('should not return expired sessions', async () => {
      await sessionService.createSession({
        userId,
        token: 'token-active',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-expired',
        expiresInSeconds: -1, // Already expired
      });

      const sessions = await sessionService.getActiveSessions(userId);

      expect(sessions).toHaveLength(1);
      expect(sessions[0].token).toBe('token-active');
    });

    it('should return empty array if no active sessions', async () => {
      const sessions = await sessionService.getActiveSessions(userId);

      expect(sessions).toHaveLength(0);
    });
  });

  // ===========================================================================
  // Test 3: Get Session by Token
  // ===========================================================================

  describe('Get Session by Token', () => {
    it('should retrieve session by token', async () => {
      const token = `token-${Date.now()}`;
      const created = await sessionService.createSession({
        userId,
        token,
        deviceName: 'Chrome',
        expiresInSeconds: 3600,
      });

      const session = await sessionService.getSessionByToken(token);

      expect(session).toBeTruthy();
      expect(session?.id).toBe(created.id);
      expect(session?.token).toBe(token);
    });

    it('should return null for non-existent token', async () => {
      const session = await sessionService.getSessionByToken('non-existent-token');

      expect(session).toBeNull();
    });

    it('should return null for expired token', async () => {
      const token = `token-${Date.now()}`;
      await sessionService.createSession({
        userId,
        token,
        expiresInSeconds: -1, // Already expired
      });

      const session = await sessionService.getSessionByToken(token);

      expect(session).toBeNull();
    });
  });

  // ===========================================================================
  // Test 4: Update Last Activity
  // ===========================================================================

  describe('Update Last Activity', () => {
    it('should update last activity timestamp', async () => {
      const session = await sessionService.createSession({
        userId,
        token: 'token-test',
        expiresInSeconds: 3600,
      });

      const originalLastActivity = session.lastActivityAt;

      // Wait a bit to ensure timestamp changes
      await new Promise((resolve) => setTimeout(resolve, 100));

      await sessionService.updateLastActivity(session.id);

      const result = await pool.query('SELECT last_activity_at FROM user_sessions WHERE id = $1', [
        session.id,
      ]);

      const updatedLastActivity = new Date(result.rows[0].last_activity_at);

      expect(updatedLastActivity.getTime()).toBeGreaterThan(originalLastActivity.getTime());
    });
  });

  // ===========================================================================
  // Test 5: Revoke Session
  // ===========================================================================

  describe('Revoke Session', () => {
    it('should revoke specific session', async () => {
      const session = await sessionService.createSession({
        userId,
        token: 'token-test',
        expiresInSeconds: 3600,
      });

      const revoked = await sessionService.revokeSession(session.id, userId);

      expect(revoked).toBe(true);

      const sessions = await sessionService.getActiveSessions(userId);
      expect(sessions).toHaveLength(0);
    });

    it('should return false if session not found', async () => {
      const revoked = await sessionService.revokeSession(
        '00000000-0000-0000-0000-000000000000',
        userId
      );

      expect(revoked).toBe(false);
    });

    it('should not revoke session of different user', async () => {
      const org = await seedOrganization();
      const user2 = await seedUser(org.id);

      const session = await sessionService.createSession({
        userId: user2.id,
        token: 'token-test',
        expiresInSeconds: 3600,
      });

      const revoked = await sessionService.revokeSession(session.id, userId);

      expect(revoked).toBe(false);
    });
  });

  // ===========================================================================
  // Test 6: Revoke All Other Sessions
  // ===========================================================================

  describe('Revoke All Other Sessions', () => {
    it('should revoke all sessions except current', async () => {
      const session1 = await sessionService.createSession({
        userId,
        token: 'token-1',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-2',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-3',
        expiresInSeconds: 3600,
      });

      const count = await sessionService.revokeAllOtherSessions(userId, session1.id);

      expect(count).toBe(2);

      const sessions = await sessionService.getActiveSessions(userId);
      expect(sessions).toHaveLength(1);
      expect(sessions[0].id).toBe(session1.id);
    });

    it('should return 0 if only one session exists', async () => {
      const session = await sessionService.createSession({
        userId,
        token: 'token-only',
        expiresInSeconds: 3600,
      });

      const count = await sessionService.revokeAllOtherSessions(userId, session.id);

      expect(count).toBe(0);
    });
  });

  // ===========================================================================
  // Test 7: Revoke All Sessions
  // ===========================================================================

  describe('Revoke All Sessions', () => {
    it('should revoke all user sessions', async () => {
      await sessionService.createSession({
        userId,
        token: 'token-1',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-2',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-3',
        expiresInSeconds: 3600,
      });

      const count = await sessionService.revokeAllSessions(userId);

      expect(count).toBe(3);

      const sessions = await sessionService.getActiveSessions(userId);
      expect(sessions).toHaveLength(0);
    });

    it('should return 0 if no sessions exist', async () => {
      const count = await sessionService.revokeAllSessions(userId);

      expect(count).toBe(0);
    });
  });

  // ===========================================================================
  // Test 8: Cleanup Expired Sessions
  // ===========================================================================

  describe('Cleanup Expired Sessions', () => {
    it('should delete expired sessions', async () => {
      await sessionService.createSession({
        userId,
        token: 'token-active',
        expiresInSeconds: 3600,
      });

      await sessionService.createSession({
        userId,
        token: 'token-expired',
        expiresInSeconds: -1,
      });

      const count = await sessionService.cleanupExpiredSessions();

      expect(count).toBeGreaterThanOrEqual(1);

      const allSessions = await pool.query('SELECT * FROM user_sessions WHERE user_id = $1', [
        userId,
      ]);

      expect(allSessions.rows).toHaveLength(1);
      expect(allSessions.rows[0].token).toBe('token-active');
    });

    it('should return 0 if no expired sessions', async () => {
      await sessionService.createSession({
        userId,
        token: 'token-active',
        expiresInSeconds: 3600,
      });

      const count = await sessionService.cleanupExpiredSessions();

      expect(count).toBe(0);
    });
  });
});
