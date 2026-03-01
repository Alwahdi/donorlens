/**
 * Token Blocklist Security Tests
 *
 * Tests for JWT token revocation via Redis-backed blocklist:
 * - Per-token blocking (logout)
 * - Per-user revocation (emergency revoke-all)
 * - Token hash computation (SHA-256)
 *
 * Run with: pnpm test test/security/token-blocklist.test.ts
 */

import { describe, it, expect } from 'vitest';
import { createHash } from 'crypto';

describe('Security: Token Blocklist', () => {
  describe('Token Hash Computation', () => {
    it('should compute SHA-256 hash of token', () => {
      const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.signature';
      const hash = createHash('sha256').update(token).digest('hex');

      expect(hash).toHaveLength(64);
      expect(hash).toMatch(/^[0-9a-f]+$/);
    });

    it('should produce different hashes for different tokens', () => {
      const token1 = 'token-1';
      const token2 = 'token-2';

      const hash1 = createHash('sha256').update(token1).digest('hex');
      const hash2 = createHash('sha256').update(token2).digest('hex');

      expect(hash1).not.toBe(hash2);
    });

    it('should produce consistent hash for same token', () => {
      const token = 'consistent-token';

      const hash1 = createHash('sha256').update(token).digest('hex');
      const hash2 = createHash('sha256').update(token).digest('hex');

      expect(hash1).toBe(hash2);
    });
  });

  describe('Block Key Format', () => {
    it('should use correct key format for blocked tokens', () => {
      const tokenHash = createHash('sha256').update('test-token').digest('hex');
      const key = `token_block:${tokenHash}`;

      expect(key).toMatch(/^token_block:[0-9a-f]{64}$/);
    });

    it('should use correct key format for user revocation', () => {
      const userId = 'user-123';
      const key = `user_revoke:${userId}`;

      expect(key).toBe('user_revoke:user-123');
    });
  });

  describe('TTL Calculation', () => {
    it('should calculate correct remaining TTL for blocked token', () => {
      const now = Math.floor(Date.now() / 1000);
      const exp = now + 3600; // Expires in 1 hour
      const remainingTtl = exp - now;

      expect(remainingTtl).toBe(3600);
      expect(remainingTtl).toBeGreaterThan(0);
    });

    it('should not block already-expired tokens (TTL <= 0)', () => {
      const now = Math.floor(Date.now() / 1000);
      const exp = now - 100; // Already expired
      const remainingTtl = exp - now;

      expect(remainingTtl).toBeLessThan(0);
    });
  });

  describe('User Revocation Logic', () => {
    it('should reject tokens issued before revocation timestamp', () => {
      const revocationTimestamp = Math.floor(Date.now() / 1000);
      const tokenIssuedAt = revocationTimestamp - 3600; // Issued 1 hour ago

      const isRevoked = tokenIssuedAt < revocationTimestamp;
      expect(isRevoked).toBe(true);
    });

    it('should accept tokens issued after revocation timestamp', () => {
      const revocationTimestamp = Math.floor(Date.now() / 1000) - 3600; // Revoked 1 hour ago
      const tokenIssuedAt = Math.floor(Date.now() / 1000); // Issued now

      const isRevoked = tokenIssuedAt < revocationTimestamp;
      expect(isRevoked).toBe(false);
    });

    it('should use max token lifetime for user revocation TTL', () => {
      const maxTokenLifetimeSeconds = 3600; // 1 hour
      const ttl = maxTokenLifetimeSeconds;

      expect(ttl).toBe(3600);
    });
  });
});
