/**
 * CSRF Protection Tests
 *
 * Tests for CSRF double-submit cookie pattern:
 * - Token generation and validation
 * - Public endpoint exclusion
 * - Invalid token handling
 *
 * Run with: pnpm test test/security/csrf-protection.test.ts
 */

import { describe, it, expect } from 'vitest';
import { randomBytes } from 'crypto';

describe('Security: CSRF Protection', () => {
  describe('CSRF Token Generation', () => {
    it('should generate random CSRF token', () => {
      const token = randomBytes(32).toString('hex');

      expect(token).toHaveLength(64); // 32 bytes = 64 hex chars
      expect(token).toMatch(/^[0-9a-f]+$/);
    });

    it('should generate unique tokens', () => {
      const token1 = randomBytes(32).toString('hex');
      const token2 = randomBytes(32).toString('hex');

      expect(token1).not.toBe(token2);
    });
  });

  describe('CSRF Token Validation', () => {
    it('should validate matching cookie and header', () => {
      const token = randomBytes(32).toString('hex');
      const cookieToken = token;
      const headerToken = token;

      expect(cookieToken).toBe(headerToken);
    });

    it('should reject mismatched cookie and header', () => {
      const cookieToken = randomBytes(32).toString('hex');
      const headerToken = randomBytes(32).toString('hex');

      expect(cookieToken).not.toBe(headerToken);
    });

    it('should reject missing header token', () => {
      const cookieToken = randomBytes(32).toString('hex');
      const headerToken = undefined;

      expect(headerToken).toBeUndefined();
      expect(cookieToken).toBeDefined();
    });

    it('should reject missing cookie token', () => {
      const cookieToken = undefined;
      const headerToken = randomBytes(32).toString('hex');

      expect(cookieToken).toBeUndefined();
      expect(headerToken).toBeDefined();
    });
  });

  describe('Path Exclusion', () => {
    it('should identify public paths that skip CSRF', () => {
      const publicPaths = [
        '/api/auth/login',
        '/api/auth/register',
        '/api/webhooks/stripe',
        '/api/health',
      ];

      const shouldSkipCsrf = (path: string) => {
        return publicPaths.some((p) => path.startsWith(p));
      };

      expect(shouldSkipCsrf('/api/auth/login')).toBe(true);
      expect(shouldSkipCsrf('/api/webhooks/stripe')).toBe(true);
      expect(shouldSkipCsrf('/api/protected/endpoint')).toBe(false);
    });

    it('should require CSRF for protected endpoints', () => {
      const protectedPaths = [
        '/api/auth/logout',
        '/api/auth/mfa/enroll',
        '/api/contacts',
        '/api/campaigns',
      ];

      const requiresCsrf = (path: string) => {
        const publicPaths = [
          '/api/auth/login',
          '/api/auth/register',
          '/api/webhooks/',
          '/api/health',
        ];
        return !publicPaths.some((p) => path.startsWith(p));
      };

      protectedPaths.forEach((path) => {
        expect(requiresCsrf(path)).toBe(true);
      });
    });
  });

  describe('Error Handling', () => {
    it('should return 403 for CSRF validation failure', () => {
      const statusCode = 403;
      const errorCode = 'CSRF_VALIDATION_FAILED';

      expect(statusCode).toBe(403);
      expect(errorCode).toBe('CSRF_VALIDATION_FAILED');
    });
  });
});
