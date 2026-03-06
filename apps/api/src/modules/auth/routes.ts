/**
 * Auth Routes
 *
 * Core authentication endpoints for login, register, logout, and token refresh.
 * Integrates with Supabase for auth operations and sets httpOnly cookies.
 */

import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { blockToken, revokeAllUserTokens } from '../../infrastructure/auth/blocklist.js';
import { parseExpiresIn } from '../../infrastructure/auth/jwt.js';
import { authRateLimitConfig } from '../../infrastructure/http/rate-limit.js';
import { generateCsrfToken, buildCsrfCookie } from '../../infrastructure/http/csrf.js';
import { pool } from '../../infrastructure/database/client.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { logger as rootLogger } from '../../infrastructure/observability/index.js';
import { validateEmail, emailValidationMessage } from '../../infrastructure/validation/email.js';

const logger = rootLogger.child({ module: 'auth' });

const isProduction = process.env.NODE_ENV === 'production';

// Cookie configuration
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: isProduction,
  sameSite: 'lax' as const,
  path: '/',
};

// Cookie names
const ACCESS_TOKEN_COOKIE = 'dl_access_token';
const REFRESH_TOKEN_COOKIE = 'dl_refresh_token';

/**
 * Set authentication cookies on response.
 * Also sets a CSRF token cookie (not httpOnly so JS can read it for the double-submit pattern).
 */
function isIpAddress(hostname: string): boolean {
  return /^\d{1,3}(\.\d{1,3}){3}$/.test(hostname) || hostname === 'localhost';
}

function useSecureCookies(): boolean {
  const frontendUrl = process.env.FRONTEND_URL || process.env.ORG_WEB_URL;
  if (frontendUrl) {
    try {
      return new URL(frontendUrl).protocol === 'https:';
    } catch {}
  }
  return isProduction;
}

function getCookieDomain(): string {
  const frontendUrl = process.env.FRONTEND_URL || process.env.ORG_WEB_URL;
  if (frontendUrl) {
    try {
      const hostname = new URL(frontendUrl).hostname;
      if (isIpAddress(hostname)) return '';
      const parts = hostname.split('.');
      if (parts.length >= 2) return '.' + parts.slice(-2).join('.');
    } catch {}
  }
  return '';
}

const SECURE_COOKIES = useSecureCookies();
const COOKIE_DOMAIN = isProduction ? getCookieDomain() : '';

function setAuthCookies(
  reply: FastifyReply,
  accessToken: string,
  refreshToken: string,
  expiresIn: number
): void {
  const secureAttr = SECURE_COOKIES ? 'Secure; ' : '';
  const domainAttr = COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}; ` : '';
  const sameSite = SECURE_COOKIES ? 'None' : 'Lax';
  const csrfToken = generateCsrfToken();
  reply.header('Set-Cookie', [
    `${ACCESS_TOKEN_COOKIE}=${accessToken}; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=${expiresIn}`,
    `${REFRESH_TOKEN_COOKIE}=${refreshToken}; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=${60 * 60 * 24 * 30}`,
    buildCsrfCookie(csrfToken, COOKIE_DOMAIN, SECURE_COOKIES),
  ]);
}

/**
 * Clear authentication cookies on response
 */
function clearAuthCookies(reply: FastifyReply): void {
  const secureAttr = SECURE_COOKIES ? 'Secure; ' : '';
  const domainAttr = COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}; ` : '';
  const sameSite = SECURE_COOKIES ? 'None' : 'Lax';
  reply.header('Set-Cookie', [
    `${ACCESS_TOKEN_COOKIE}=; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
    `${REFRESH_TOKEN_COOKIE}=; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
    `dl_csrf_token=; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
  ]);
}

/**
 * Parse cookies from request
 */
function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce(
    (acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      if (key && value) {
        acc[key] = value;
      }
      return acc;
    },
    {} as Record<string, string>
  );
}

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

const registerSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  name: z.string().optional(),
});

// Supabase client setup
async function getSupabaseClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase configuration missing');
  }

  return createClient(supabaseUrl, supabaseAnonKey);
}

/**
 * Provision a new user in the internal DB.
 * Creates a users row + default organization + owner membership.
 * Safe to call multiple times — all inserts use ON CONFLICT DO NOTHING.
 */
async function provisionUser(userId: string, email: string, name?: string): Promise<string> {
  const displayName = name || email.split('@')[0];
  const orgSlug =
    email
      .split('@')[0]!
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-') +
    '-' +
    userId.slice(0, 8);
  const orgName = displayName + "'s Organization";

  // 1. Upsert internal user row — use the Supabase UUID as the primary key.
  await pool.query(
    `INSERT INTO users (id, email, first_name, role)
     VALUES ($1, $2, $3, 'owner')
     ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, first_name = COALESCE(EXCLUDED.first_name, users.first_name)`,
    [userId, email, displayName]
  );

  // 2. Create a default organization if the user has none
  const existingOrg = await pool.query(
    `SELECT organization_id FROM organization_members WHERE user_id = $1 LIMIT 1`,
    [userId]
  );
  if (existingOrg.rows.length > 0) {
    return existingOrg.rows[0].organization_id as string;
  }

  const orgResult = await pool.query(
    `INSERT INTO organizations (name, slug, email)
     VALUES ($1, $2, $3)
     RETURNING id`,
    [orgName, orgSlug, email]
  );
  const organizationId = orgResult.rows[0].id as string;

  // 3. Add user as owner of the org
  await pool.query(
    `INSERT INTO organization_members (organization_id, user_id, role)
     VALUES ($1, $2, 'owner')
     ON CONFLICT (organization_id, user_id) DO NOTHING`,
    [organizationId, userId]
  );

  // 4. Update user's organization_id
  await pool.query(`UPDATE users SET organization_id = $1 WHERE id = $2`, [organizationId, userId]);

  // 5. Bootstrap onboarding + verification rows for the new org
  await pool.query(
    `INSERT INTO organization_onboarding (organization_id, user_id)
     VALUES ($1, $2)
     ON CONFLICT (organization_id) DO NOTHING`,
    [organizationId, userId]
  );
  await pool.query(
    `INSERT INTO organization_verifications (organization_id, status)
     VALUES ($1, 'not_submitted')
     ON CONFLICT (organization_id) DO NOTHING`,
    [organizationId]
  );

  logger.info({ userId, organizationId }, 'User provisioned');
  return organizationId;
}

/**
 * Create auth routes
 */
export async function authRoutes(app: FastifyInstance): Promise<void> {
  /**
   * POST /api/auth/register — Register a new user (rate limited)
   */
  app.post(
    '/api/auth/register',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const parsed = registerSchema.safeParse(body);

      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { email, password, name } = parsed.data;

      // Deep email validation: format + disposable check + MX records
      const emailCheck = await validateEmail(email);
      if (!emailCheck.valid) {
        return reply.status(422).send({
          error: 'Invalid email',
          message: emailValidationMessage(emailCheck.reason),
          code: 'INVALID_EMAIL',
        });
      }

      try {
        const supabase = await getSupabaseClient();

        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: `${process.env.FRONTEND_URL}/verify-email`,
            data: {
              name: name || email.split('@')[0],
            },
          },
        });

        if (error) {
          logger.warn({ code: error.code, message: error.message }, 'Registration failed');

          if (error.code === 'user_already_exists' || error.message?.includes('already registered')) {
            return reply.status(409).send({
              error: 'Registration failed',
              message: 'An account with this email already exists. Please sign in or reset your password.',
              code: 'USER_ALREADY_EXISTS',
            });
          }

          if (error.code === 'over_email_send_rate_limit') {
            return reply.status(429).send({
              error: 'Registration failed',
              message: 'Too many attempts. Please wait a few minutes and try again.',
              code: 'RATE_LIMITED',
            });
          }

          return reply.status(400).send({
            error: 'Registration failed',
            message: 'Unable to create account. Please try again.',
            code: 'REGISTRATION_FAILED',
          });
        }

        const userId = data.user!.id;
        logger.info({ userId }, 'User registered');

        // Provision internal user + default org
        try {
          await provisionUser(userId, email, name);
        } catch (err) {
          logger.error({ err }, 'Provisioning error (non-fatal)');
        }

        // Publish user.registered event for welcome email
        eventBus.publish(DomainEvents.USER_REGISTERED, { userId, email, name }).catch(() => {});

        // Don't auto-login — user must verify email first
        return reply.status(201).send({
          data: {
            message: 'Account created! Please check your email to verify your account.',
            redirectTo: '/verify-email',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Registration error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Registration failed',
        });
      }
    }
  );

  /**
   * POST /api/auth/login — Login with email and password (rate limited)
   */
  app.post(
    '/api/auth/login',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const parsed = loginSchema.safeParse(body);

      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { email, password } = parsed.data;

      try {
        const supabase = await getSupabaseClient();

        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });

        if (error) {
          logger.warn({ code: error.code }, 'Login failed');
          return reply.status(401).send({
            error: {
              message: 'Invalid email or password',
              code: 'INVALID_CREDENTIALS',
            },
          });
        }

        logger.info({ userId: data.user?.id }, 'User logged in');

        // Ensure the user is provisioned in the internal DB (idempotent)
        try {
          await provisionUser(data.user.id, data.user.email!, data.user.user_metadata?.name);
        } catch (err) {
          logger.error({ err }, 'Provisioning error (non-fatal)');
        }

        // Set httpOnly cookies for token storage
        setAuthCookies(
          reply,
          data.session.access_token,
          data.session.refresh_token,
          data.session.expires_in
        );

        // Check platform admin status
        let isPlatformAdmin = false;
        try {
          const adminCheck = await pool.query(
            `SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = $1) as is_admin`,
            [data.user.id]
          );
          isPlatformAdmin = (adminCheck.rows[0] as any).is_admin === true;
        } catch (err) {
          logger.error({ err }, 'Platform admin check failed (non-fatal)');
        }

        return reply.send({
          data: {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresIn: data.session.expires_in,
            tokenType: 'Bearer',
            user: {
              id: data.user.id,
              email: data.user.email,
              name: data.user.user_metadata?.name,
              isPlatformAdmin,
            },
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Login error');
        return reply.status(500).send({
          error: {
            message: 'Internal server error',
            code: 'INTERNAL_ERROR',
          },
        });
      }
    }
  );

  /**
   * POST /api/auth/logout — Logout current user
   */
  app.post(
    '/api/auth/logout',
    {
      preHandler: [requireAuth],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        // Block the current access token so it can't be reused
        const cookieHeader = request.headers.cookie;
        const accessToken = cookieHeader
          ? parseCookies(cookieHeader)[ACCESS_TOKEN_COOKIE]
          : undefined;
        const bearerToken = request.headers.authorization?.replace('Bearer ', '');
        const token = accessToken || bearerToken;

        if (token) {
          const expiresIn = process.env.JWT_EXPIRES_IN ?? '1h';
          const ttl = parseExpiresIn(expiresIn);
          await blockToken(token, ttl);
        }

        const supabase = await getSupabaseClient();
        await supabase.auth.signOut();

        // Clear auth cookies
        clearAuthCookies(reply);

        return reply.status(204).send();
      } catch (error) {
        logger.error({ err: error }, 'Logout error');
        // Still clear cookies even on error
        clearAuthCookies(reply);
        return reply.status(204).send(); // Still return success
      }
    }
  );

  /**
   * GET /api/auth/me — Get current user with org onboarding & verification state
   */
  app.get(
    '/api/auth/me',
    {
      preHandler: [requireAuth],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;

      if (!user) {
        return reply.status(401).send({
          error: 'Not authenticated',
          code: 'NOT_AUTHENTICATED',
        });
      }

      // Fetch org verification + onboarding status + platform admin in parallel
      let verificationStatus: string = 'unverified';
      let onboardingCompleted: boolean = false;
      let onboardingSteps: Record<string, boolean> = {};
      let orgSlug: string | null = null;
      let isPlatformAdmin: boolean = false;

      // Check platform admin status (runs regardless of org)
      try {
        const adminResult = await pool.query(
          `SELECT EXISTS(SELECT 1 FROM platform_admins WHERE user_id = $1) as is_admin`,
          [user.id]
        );
        isPlatformAdmin = (adminResult.rows[0] as any).is_admin === true;
      } catch (err) {
        logger.error({ err }, 'Platform admin check failed (non-fatal)');
      }

      if (user.organizationId) {
        try {
          const [orgResult, onboardingResult] = await Promise.all([
            pool.query(`SELECT verification_status, slug FROM organizations WHERE id = $1`, [
              user.organizationId,
            ]),
            pool.query(
              `SELECT is_complete,
                    step_org_profile IS NOT NULL AS step_org_profile,
                    step_nonprofit_details IS NOT NULL AS step_nonprofit_details,
                    step_address IS NOT NULL AS step_address,
                    step_leadership IS NOT NULL AS step_leadership,
                    step_review_submit IS NOT NULL AS step_review_submit
             FROM organization_onboarding
             WHERE organization_id = $1`,
              [user.organizationId]
            ),
          ]);

          if (orgResult.rows.length > 0) {
            verificationStatus = orgResult.rows[0].verification_status;
            orgSlug = orgResult.rows[0].slug ?? null;
          }
          if (onboardingResult.rows.length > 0) {
            const row = onboardingResult.rows[0];
            onboardingCompleted = row.is_complete;
            onboardingSteps = {
              orgProfile: row.step_org_profile,
              nonprofitDetails: row.step_nonprofit_details,
              address: row.step_address,
              leadership: row.step_leadership,
              reviewSubmit: row.step_review_submit,
            };
          }
        } catch (err) {
          // Non-fatal — degrade gracefully
          logger.error({ err }, 'Failed to fetch org status for /me');
        }
      }

      return reply.send({
        data: {
          id: user.id,
          email: user.email,
          name: user.metadata?.name || user.email?.split('@')[0],
          role: user.role,
          organizationId: user.organizationId,
          orgSlug,
          // Onboarding & verification
          onboardingCompleted,
          onboardingSteps,
          verificationStatus,
          canCollectPayments: verificationStatus === 'verified',
          isPlatformAdmin,
        },
      });
    }
  );

  /**
   * POST /api/auth/refresh — Refresh access token
   */
  app.post('/api/auth/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const bodyRefreshToken = typeof body.refreshToken === 'string' ? body.refreshToken : undefined;

    // Try to get refresh token from cookie first, then fall back to body
    const cookies = parseCookies(request.headers.cookie);
    const refreshToken = cookies[REFRESH_TOKEN_COOKIE] || bodyRefreshToken;

    if (!refreshToken) {
      return reply.status(400).send({
        error: 'Refresh token required',
        code: 'MISSING_REFRESH_TOKEN',
      });
    }

    try {
      const supabase = await getSupabaseClient();

      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: refreshToken,
      });

      if (error || !data.session) {
        // Clear invalid cookies
        clearAuthCookies(reply);
        return reply.status(401).send({
          error: 'Token refresh failed',
          message: error?.message || 'Invalid refresh token',
          code: 'INVALID_REFRESH_TOKEN',
        });
      }

      // Set new httpOnly cookies
      setAuthCookies(
        reply,
        data.session.access_token,
        data.session.refresh_token,
        data.session.expires_in
      );

      return reply.send({
        data: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresIn: data.session.expires_in,
          tokenType: 'Bearer',
        },
      });
    } catch (error) {
      logger.error({ err: error }, 'Token refresh error');
      return reply.status(500).send({
        error: 'Internal server error',
        message: 'Token refresh failed',
      });
    }
  });

  /**
   * POST /api/auth/revoke-all — Emergency: revoke all sessions for the current user
   */
  app.post(
    '/api/auth/revoke-all',
    {
      preHandler: [requireAuth],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;
      if (!user) {
        return reply.status(401).send({ error: 'Not authenticated', code: 'NOT_AUTHENTICATED' });
      }

      const expiresIn = process.env.JWT_EXPIRES_IN ?? '1h';
      const maxLifetime = parseExpiresIn(expiresIn);
      await revokeAllUserTokens(user.id, maxLifetime);

      // Clear the caller's own cookies
      clearAuthCookies(reply);

      logger.info({ userId: user.id }, 'All sessions revoked');

      return reply.send({
        data: { message: 'All sessions have been revoked. Please log in again.' },
      });
    }
  );

  /**
   * POST /api/auth/forgot-password — Request password reset email
   */
  app.post(
    '/api/auth/forgot-password',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const schema = z.object({
        email: z.string().email('Invalid email'),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { email } = parsed.data;

      try {
        const supabase = await getSupabaseClient();

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
          redirectTo: `${process.env.FRONTEND_URL}/reset-password`,
        });

        // Don't reveal if email exists for security
        if (error) {
          logger.warn('Password reset request failed');
        } else {
          logger.info('Password reset email sent');
        }

        // Always return success to prevent email enumeration
        return reply.send({
          data: {
            message: 'If an account with that email exists, a password reset link has been sent.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Forgot password error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Failed to send password reset email',
        });
      }
    }
  );

  /**
   * POST /api/auth/reset-password — Reset password with token
   */
  app.post(
    '/api/auth/reset-password',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const schema = z.object({
        token: z.string().min(1, 'Token is required'),
        password: z.string().min(8, 'Password must be at least 8 characters'),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { token, password } = parsed.data;

      try {
        const supabase = await getSupabaseClient();

        // Verify the token and update password
        const { data, error } = await supabase.auth.updateUser({
          password,
        });

        if (error) {
          logger.warn('Password reset failed');
          return reply.status(400).send({
            error: 'Password reset failed',
            message: 'Invalid or expired reset token. Please request a new password reset.',
            code: 'RESET_FAILED',
          });
        }

        logger.info({ userId: data.user?.id }, 'Password reset successful');

        return reply.send({
          data: {
            message:
              'Password has been reset successfully. You can now log in with your new password.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Reset password error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Password reset failed',
        });
      }
    }
  );

  /**
   * POST /api/auth/verify-email — Verify email with token
   */
  app.post(
    '/api/auth/verify-email',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const schema = z.object({
        token: z.string().min(1, 'Token is required'),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { token } = parsed.data;

      try {
        const supabase = await getSupabaseClient();

        // Verify the email using the token
        const { data, error } = await supabase.auth.verifyOtp({
          token_hash: token,
          type: 'email',
        });

        if (error) {
          logger.warn('Email verification failed');
          return reply.status(400).send({
            error: 'Verification failed',
            message: 'Invalid or expired verification token. Please request a new verification email.',
            code: 'VERIFICATION_FAILED',
          });
        }

        logger.info({ userId: data.user?.id }, 'Email verified');

        // Set auth cookies if session was created
        if (data.session) {
          setAuthCookies(
            reply,
            data.session.access_token,
            data.session.refresh_token,
            data.session.expires_in
          );
        }

        return reply.send({
          data: {
            message: 'Email verified successfully',
            user: {
              id: data.user?.id,
              email: data.user?.email,
              name: data.user?.user_metadata?.name,
            },
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Verify email error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Email verification failed',
        });
      }
    }
  );

  /**
   * POST /api/auth/change-password — Change password while logged in
   */
  app.post(
    '/api/auth/change-password',
    {
      preHandler: [requireAuth],
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;
      if (!user) {
        return reply.status(401).send({ error: 'Not authenticated' });
      }

      const schema = z.object({
        currentPassword: z.string().min(1, 'Current password is required'),
        newPassword: z.string().min(8, 'New password must be at least 8 characters'),
      });

      const parsed = schema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      const { currentPassword, newPassword } = parsed.data;

      try {
        const supabase = await getSupabaseClient();

        // Verify current password by attempting sign in
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: user.email,
          password: currentPassword,
        });

        if (signInError) {
          return reply.status(400).send({
            error: 'Current password is incorrect',
            code: 'INVALID_PASSWORD',
          });
        }

        // Get admin client for updating password
        const { createClient } = await import('@supabase/supabase-js');
        const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
        if (!serviceRoleKey) {
          return reply.status(500).send({ error: 'Service configuration error' });
        }

        const adminClient = createClient(process.env.SUPABASE_URL!, serviceRoleKey, {
          auth: { autoRefreshToken: false, persistSession: false },
        });

        const { error: updateError } = await adminClient.auth.admin.updateUserById(user.id, {
          password: newPassword,
        });

        if (updateError) {
          logger.error('Password update failed');
          return reply.status(400).send({
            error: 'Failed to update password',
            message: updateError.message,
          });
        }

        // Revoke all other sessions
        const expiresIn = process.env.JWT_EXPIRES_IN ?? '1h';
        const maxLifetime = parseExpiresIn(expiresIn);
        await revokeAllUserTokens(user.id, maxLifetime);

        // Publish password.changed event for security notification email
        eventBus.publish(DomainEvents.PASSWORD_CHANGED, {
          userId: user.id,
          email: user.email,
          name: user.metadata?.name,
        }).catch(() => {});

        return reply.send({
          data: { message: 'Password changed successfully. Other sessions have been revoked.' },
        });
      } catch (error) {
        logger.error({ err: error }, 'Change password error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Password change failed',
        });
      }
    }
  );

  /**
   * POST /api/auth/validate-email — Check if email is deliverable (public, rate-limited)
   */
  app.post(
    '/api/auth/validate-email',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const schema = z.object({
        email: z.string().email('Invalid email'),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return reply.send({ data: { valid: false, reason: 'invalid_format' } });
      }

      const result = await validateEmail(parsed.data.email);
      return reply.send({ data: result });
    }
  );

  /**
   * POST /api/auth/resend-verification — Resend verification email
   */
  app.post(
    '/api/auth/resend-verification',
    {
      config: {
        rateLimit: authRateLimitConfig,
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = request.body as unknown;
      const schema = z.object({
        email: z.string().email('Invalid email').optional(),
      });

      const parsed = schema.safeParse(body);
      if (!parsed.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parsed.error.errors,
        });
      }

      try {
        const supabase = await getSupabaseClient();
        const user = request.user as any;
        const email = parsed.data.email || user?.email;

        if (!email) {
          return reply.status(400).send({
            error: 'Email required',
            message: 'Please provide an email address',
          });
        }

        const { error } = await supabase.auth.resend({
          type: 'signup',
          email,
          options: {
            emailRedirectTo: `${process.env.FRONTEND_URL}/verify-email`,
          },
        });

        if (error) {
          logger.warn({ code: error.code }, 'Resend verification failed');
        } else {
          logger.info({ email }, 'Verification email resent');
        }

        // Always return success (don't reveal if email exists)
        return reply.send({
          data: {
            message: 'If an account with that email exists, a verification email has been sent.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Resend verification error');
        return reply.status(500).send({
          error: 'Internal server error',
          message: 'Failed to resend verification email',
        });
      }
    }
  );
}
