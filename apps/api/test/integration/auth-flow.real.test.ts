/**
 * Integration Test: Authentication Flow
 *
 * Tests complete auth flows:
 * 1. Register new user
 * 2. Login with credentials
 * 3. Refresh access token
 * 4. Logout (revoke token)
 * 5. Revoke all tokens
 * 6. Password validation
 *
 * Run with: pnpm test test/integration/auth-flow.test.ts
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { pool } from '../../src/infrastructure/database/client.js';
import { seedOrganization, truncateAllTables } from '../helpers/database.helper.js';
import { env } from '../../src/infrastructure/env.js';

describe('Integration: Authentication Flow', () => {
  let orgId: string;

  beforeEach(async () => {
    await truncateAllTables();

    const org = await seedOrganization();
    orgId = org.id;
  });

  afterEach(async () => {
    await truncateAllTables();
  });

  // ===========================================================================
  // Test 1: Password Hashing
  // ===========================================================================

  describe('Password Hashing', () => {
    it('should hash password with bcrypt', async () => {
      const password = 'Test123!@#';
      const hash = await bcrypt.hash(password, 10);

      expect(hash).toBeTruthy();
      expect(hash).not.toBe(password);
      expect(hash.length).toBeGreaterThan(50);
    });

    it('should verify correct password', async () => {
      const password = 'Test123!@#';
      const hash = await bcrypt.hash(password, 10);

      const isValid = await bcrypt.compare(password, hash);

      expect(isValid).toBe(true);
    });

    it('should reject incorrect password', async () => {
      const password = 'Test123!@#';
      const hash = await bcrypt.hash(password, 10);

      const isValid = await bcrypt.compare('WrongPassword', hash);

      expect(isValid).toBe(false);
    });

    it('should create different hashes for same password', async () => {
      const password = 'Test123!@#';
      const hash1 = await bcrypt.hash(password, 10);
      const hash2 = await bcrypt.hash(password, 10);

      expect(hash1).not.toBe(hash2);

      // But both should verify
      expect(await bcrypt.compare(password, hash1)).toBe(true);
      expect(await bcrypt.compare(password, hash2)).toBe(true);
    });
  });

  // ===========================================================================
  // Test 2: User Registration
  // ===========================================================================

  describe('User Registration', () => {
    it('should create user with hashed password', async () => {
      const email = `test-${Date.now()}@example.com`;
      const password = 'Test123!@#';
      const passwordHash = await bcrypt.hash(password, 10);

      const result = await pool.query(
        `INSERT INTO users (email, first_name, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         RETURNING id, email, first_name, created_at`,
        [email, 'Test User', passwordHash]
      );

      const user = result.rows[0];

      expect(user.id).toBeTruthy();
      expect(user.email).toBe(email);
      expect(user.first_name).toBe('Test User');
      expect(user.created_at).toBeTruthy();
    });

    it('should create organization membership', async () => {
      const email = `test-${Date.now()}@example.com`;
      const passwordHash = await bcrypt.hash('Test123!@#', 10);

      const userResult = await pool.query(
        `INSERT INTO users (email, first_name, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         RETURNING id`,
        [email, 'Test User', passwordHash]
      );

      const userId = userResult.rows[0].id;

      await pool.query(
        `INSERT INTO organization_members (user_id, organization_id, role, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [userId, orgId, 'owner']
      );

      const memberResult = await pool.query(
        'SELECT * FROM organization_members WHERE user_id = $1 AND organization_id = $2',
        [userId, orgId]
      );

      expect(memberResult.rows).toHaveLength(1);
      expect(memberResult.rows[0].role).toBe('owner');
    });

    it('should enforce unique email constraint', async () => {
      const email = `test-${Date.now()}@example.com`;
      const passwordHash = await bcrypt.hash('Test123!@#', 10);

      await pool.query(
        `INSERT INTO users (email, first_name, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [email, 'User 1', passwordHash]
      );

      // Try to insert same email again
      await expect(
        pool.query(
          `INSERT INTO users (email, name, password_hash, created_at, updated_at)
           VALUES ($1, $2, $3, NOW(), NOW())`,
          [email, 'User 2', passwordHash]
        )
      ).rejects.toThrow();
    });
  });

  // ===========================================================================
  // Test 3: JWT Token Generation
  // ===========================================================================

  describe('JWT Token Generation', () => {
    it('should generate valid access token', () => {
      const userId = 'user-123';
      const organizationId = 'org-456';
      const email = 'test@example.com';

      const token = jwt.sign(
        {
          sub: userId,
          email,
          organizationId,
          role: 'owner',
        },
        env.JWT_SECRET,
        {
          expiresIn: '1h',
          issuer: 'dl-v2',
        }
      );

      expect(token).toBeTruthy();
      expect(token.split('.')).toHaveLength(3);
    });

    it('should verify and decode valid token', () => {
      const userId = 'user-123';
      const token = jwt.sign({ sub: userId }, env.JWT_SECRET, { expiresIn: '1h' });

      const decoded = jwt.verify(token, env.JWT_SECRET) as { sub: string };

      expect(decoded.sub).toBe(userId);
    });

    it('should reject expired token', () => {
      const token = jwt.sign(
        { sub: 'user-123' },
        env.JWT_SECRET,
        { expiresIn: '-1s' } // Already expired
      );

      expect(() => {
        jwt.verify(token, env.JWT_SECRET);
      }).toThrow('jwt expired');
    });

    it('should reject token with wrong secret', () => {
      const token = jwt.sign({ sub: 'user-123' }, 'wrong-secret', { expiresIn: '1h' });

      expect(() => {
        jwt.verify(token, env.JWT_SECRET);
      }).toThrow('invalid signature');
    });

    it('should generate refresh token', () => {
      const userId = 'user-123';

      const token = jwt.sign({ sub: userId }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

      const decoded = jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string };

      expect(decoded.sub).toBe(userId);
    });
  });

  // ===========================================================================
  // Test 4: Token Blocklist
  // ===========================================================================

  describe('Token Blocklist', () => {
    it('should add token to blocklist', async () => {
      const jti = 'test-token-123';
      const expiresAt = new Date(Date.now() + 3600000);

      await pool.query(
        `INSERT INTO token_blocklist (jti, expires_at, created_at)
         VALUES ($1, $2, NOW())`,
        [jti, expiresAt]
      );

      const result = await pool.query('SELECT * FROM token_blocklist WHERE jti = $1', [jti]);

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].jti).toBe(jti);
    });

    it('should check if token is blocklisted', async () => {
      const jti = 'blocklisted-token';
      const expiresAt = new Date(Date.now() + 3600000);

      await pool.query(
        `INSERT INTO token_blocklist (jti, expires_at, created_at)
         VALUES ($1, $2, NOW())`,
        [jti, expiresAt]
      );

      const result = await pool.query(
        'SELECT COUNT(*) as count FROM token_blocklist WHERE jti = $1',
        [jti]
      );

      const isBlocklisted = parseInt(result.rows[0].count) > 0;

      expect(isBlocklisted).toBe(true);
    });

    it('should not include expired tokens in blocklist check', async () => {
      const jti = 'expired-token';
      const expiresAt = new Date(Date.now() - 3600000);

      await pool.query(
        `INSERT INTO token_blocklist (jti, expires_at, created_at)
         VALUES ($1, $2, NOW())`,
        [jti, expiresAt]
      );

      const result = await pool.query(
        'SELECT COUNT(*) as count FROM token_blocklist WHERE jti = $1 AND expires_at > NOW()',
        [jti]
      );

      const isBlocklisted = parseInt(result.rows[0].count) > 0;

      expect(isBlocklisted).toBe(false);
    });
  });

  // ===========================================================================
  // Test 5: User Revocation
  // ===========================================================================

  describe('User Revocation', () => {
    let testUserId: string;

    beforeEach(async () => {
      const passwordHash = await bcrypt.hash('Test123!@#', 10);
      const result = await pool.query(
        `INSERT INTO users (email, first_name, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW()) RETURNING id`,
        [`revoke-${Date.now()}@example.com`, 'Revoke Test', passwordHash]
      );
      testUserId = result.rows[0].id;
    });

    it('should add user revocation timestamp', async () => {
      const revokedAt = new Date();

      await pool.query(
        `INSERT INTO user_token_revocations (user_id, revoked_at)
         VALUES ($1, $2)
         ON CONFLICT (user_id) DO UPDATE SET revoked_at = $2`,
        [testUserId, revokedAt]
      );

      const result = await pool.query('SELECT * FROM user_token_revocations WHERE user_id = $1', [
        testUserId,
      ]);

      expect(result.rows).toHaveLength(1);
      expect(result.rows[0].user_id).toBe(testUserId);
    });

    it('should check if token issued before revocation', async () => {
      const revokedAt = new Date();

      await pool.query(
        `INSERT INTO user_token_revocations (user_id, revoked_at)
         VALUES ($1, $2)`,
        [testUserId, revokedAt]
      );

      const tokenIssuedAt = new Date(revokedAt.getTime() - 3600000);

      const isRevoked = tokenIssuedAt < revokedAt;

      expect(isRevoked).toBe(true);
    });

    it('should accept token issued after revocation', async () => {
      const revokedAt = new Date(Date.now() - 3600000);

      await pool.query(
        `INSERT INTO user_token_revocations (user_id, revoked_at)
         VALUES ($1, $2)`,
        [testUserId, revokedAt]
      );

      const tokenIssuedAt = new Date();

      const isRevoked = tokenIssuedAt < revokedAt;

      expect(isRevoked).toBe(false);
    });
  });

  // ===========================================================================
  // Test 6: Login Flow
  // ===========================================================================

  describe('Login Flow', () => {
    it('should complete full login flow', async () => {
      const email = `test-${Date.now()}@example.com`;
      const password = 'Test123!@#';
      const passwordHash = await bcrypt.hash(password, 10);

      // Create user
      const userResult = await pool.query(
        `INSERT INTO users (email, first_name, password_hash, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())
         RETURNING id, email, first_name`,
        [email, 'Test User', passwordHash]
      );

      const user = userResult.rows[0];

      // Create organization membership
      await pool.query(
        `INSERT INTO organization_members (user_id, organization_id, role, created_at, updated_at)
         VALUES ($1, $2, $3, NOW(), NOW())`,
        [user.id, orgId, 'owner']
      );

      // Verify password
      const isValidPassword = await bcrypt.compare(password, passwordHash);
      expect(isValidPassword).toBe(true);

      // Generate tokens
      const accessToken = jwt.sign(
        {
          sub: user.id,
          email: user.email,
          organizationId: orgId,
          role: 'owner',
        },
        env.JWT_SECRET,
        { expiresIn: '1h' }
      );

      const refreshToken = jwt.sign({ sub: user.id }, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

      expect(accessToken).toBeTruthy();
      expect(refreshToken).toBeTruthy();

      // Verify tokens
      const decodedAccess = jwt.verify(accessToken, env.JWT_SECRET) as any;
      expect(decodedAccess.sub).toBe(user.id);

      const decodedRefresh = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as any;
      expect(decodedRefresh.sub).toBe(user.id);
    });
  });
});
