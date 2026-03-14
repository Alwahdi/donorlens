import type { FastifyReply } from 'fastify';
import { blockToken, revokeAllUserTokens } from '../../infrastructure/auth/blocklist.js';
import { parseExpiresIn } from '../../infrastructure/auth/jwt.js';
import { generateCsrfToken, buildCsrfCookie } from '../../infrastructure/http/csrf.js';
import { eventBus } from '../../infrastructure/events/bus.js';
import { DomainEvents } from '../../infrastructure/events/domain-events.js';
import { validateEmail, emailValidationMessage } from '../../infrastructure/validation/email.js';
import { logger as rootLogger } from '../../infrastructure/observability/index.js';
import { env } from '../../infrastructure/env.js';
import { authRepository } from './repository.js';
import type { RegisterDto, ChangePasswordDto } from './validation.js';

const logger = rootLogger.child({ module: 'auth' });

// ── Cookie Management ─────────────────────────────────────────────────────────

const ACCESS_TOKEN_COOKIE = 'dl_access_token';
const REFRESH_TOKEN_COOKIE = 'dl_refresh_token';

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
  return process.env.NODE_ENV === 'production';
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

// eslint-disable-next-line react-hooks/rules-of-hooks
const SECURE_COOKIES = useSecureCookies();
const COOKIE_DOMAIN = process.env.NODE_ENV === 'production' ? getCookieDomain() : '';

export function setAuthCookies(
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

export function clearAuthCookies(reply: FastifyReply): void {
  const secureAttr = SECURE_COOKIES ? 'Secure; ' : '';
  const domainAttr = COOKIE_DOMAIN ? `Domain=${COOKIE_DOMAIN}; ` : '';
  const sameSite = SECURE_COOKIES ? 'None' : 'Lax';
  reply.header('Set-Cookie', [
    `${ACCESS_TOKEN_COOKIE}=; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
    `${REFRESH_TOKEN_COOKIE}=; HttpOnly; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
    `dl_csrf_token=; SameSite=${sameSite}; ${secureAttr}${domainAttr}Path=/; Max-Age=0`,
  ]);
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  return cookieHeader.split(';').reduce(
    (acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      if (key && value) acc[key] = value;
      return acc;
    },
    {} as Record<string, string>
  );
}

export { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE };

// ── Supabase Client ───────────────────────────────────────────────────────────

export async function getSupabaseClient() {
  const { createClient } = await import('@supabase/supabase-js');
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error('Supabase configuration missing');
  }
  return createClient(supabaseUrl, supabaseAnonKey);
}

async function getSupabaseAdminClient() {
  const { createClient } = await import('@supabase/supabase-js');
  if (!env.SUPABASE_SERVICE_ROLE_KEY || !env.SUPABASE_URL) {
    throw new Error('Supabase service role configuration missing');
  }
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

// ── Auth Service ──────────────────────────────────────────────────────────────

export const authService = {
  async register(dto: RegisterDto) {
    const emailCheck = await validateEmail(dto.email);
    if (!emailCheck.valid) {
      return {
        error: {
          status: 422,
          message: emailValidationMessage(emailCheck.reason),
          code: 'INVALID_EMAIL',
        },
      };
    }

    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signUp({
      email: dto.email,
      password: dto.password,
      options: {
        emailRedirectTo: `${process.env.FRONTEND_URL}/verify-email`,
        data: { name: dto.name || dto.email.split('@')[0] },
      },
    });

    if (error) {
      logger.warn({ code: error.code, message: error.message }, 'Registration failed');

      if (error.code === 'user_already_exists' || error.message?.includes('already registered')) {
        // Return generic message to prevent email enumeration
        return {
          error: {
            status: 400,
            message: 'Unable to create account. Please check your details or try signing in.',
            code: 'REGISTRATION_FAILED',
          },
        };
      }
      if (error.code === 'over_email_send_rate_limit') {
        return {
          error: {
            status: 429,
            message: 'Too many attempts. Please wait a few minutes and try again.',
            code: 'RATE_LIMITED',
          },
        };
      }
      return {
        error: {
          status: 400,
          message: 'Unable to create account. Please try again.',
          code: 'REGISTRATION_FAILED',
        },
      };
    }

    const userId = data.user!.id;
    logger.info({ userId }, 'User registered');

    try {
      await this.provisionUser(userId, dto.email, dto.name);
    } catch (err) {
      logger.error({ err }, 'Provisioning error (non-fatal)');
    }

    eventBus
      .publish(DomainEvents.USER_REGISTERED, {
        userId,
        email: dto.email,
        name: dto.name,
      })
      .catch(() => {});

    return { data: { userId } };
  },

  async login(email: string, password: string) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      logger.warn({ code: error.code }, 'Login failed');
      return {
        error: { status: 401, message: 'Invalid email or password', code: 'INVALID_CREDENTIALS' },
      };
    }

    logger.info({ userId: data.user?.id }, 'User logged in');

    try {
      await this.provisionUser(data.user.id, data.user.email!, data.user.user_metadata?.name);
    } catch (err) {
      logger.error({ err }, 'Provisioning error (non-fatal)');
    }

    let isPlatformAdmin = false;
    try {
      isPlatformAdmin = await authRepository.isPlatformAdmin(data.user.id);
    } catch (err) {
      logger.error({ err }, 'Platform admin check failed (non-fatal)');
    }

    return {
      data: {
        session: data.session,
        user: {
          id: data.user.id,
          email: data.user.email,
          name: data.user.user_metadata?.name,
          isPlatformAdmin,
        },
      },
    };
  },

  async logout(token: string | undefined) {
    if (token) {
      const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
      const ttl = parseExpiresIn(expiresIn);
      await blockToken(token, ttl);
    }
    const supabase = await getSupabaseClient();
    await supabase.auth.signOut();
  },

  async getMe(user: any) {
    let isPlatformAdmin = false;
    try {
      isPlatformAdmin = await authRepository.isPlatformAdmin(user.id);
    } catch (err) {
      logger.error({ err }, 'Platform admin check failed (non-fatal)');
    }

    let verificationStatus = 'unverified';
    let onboardingCompleted = false;
    let onboardingSteps: Record<string, boolean> = {};
    let orgSlug: string | null = null;

    if (user.organizationId) {
      try {
        const orgStatus = await authRepository.getOrgStatus(user.organizationId);
        verificationStatus = orgStatus.verificationStatus;
        orgSlug = orgStatus.orgSlug;
        onboardingCompleted = orgStatus.onboardingCompleted;
        onboardingSteps = orgStatus.onboardingSteps;
      } catch (err) {
        logger.error({ err }, 'Failed to fetch org status for /me');
      }
    }

    // Fetch email verified + MFA status from Supabase
    let emailVerified = false;
    let mfaEnabled = false;
    try {
      const adminClient = await getSupabaseAdminClient();
      const { data: supaUser } = await adminClient.auth.admin.getUserById(user.id);
      if (supaUser?.user) {
        emailVerified = !!supaUser.user.email_confirmed_at;
        const factors = supaUser.user.factors ?? [];
        mfaEnabled = factors.some((f: any) => f.status === 'verified');
      }
    } catch (err) {
      logger.error({ err }, 'Failed to fetch Supabase user for /me (non-fatal)');
    }

    return {
      id: user.id,
      email: user.email,
      name: user.metadata?.name || user.email?.split('@')[0],
      role: user.role,
      organizationId: user.organizationId,
      orgSlug,
      onboardingCompleted,
      onboardingSteps,
      verificationStatus,
      canCollectPayments: verificationStatus === 'verified',
      isPlatformAdmin,
      emailVerified,
      mfaEnabled,
    };
  },

  async refreshSession(refreshToken: string) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.refreshSession({ refresh_token: refreshToken });

    if (error || !data.session) {
      return {
        error: {
          status: 401,
          message: error?.message || 'Invalid refresh token',
          code: 'INVALID_REFRESH_TOKEN',
        },
      };
    }

    return { data: { session: data.session } };
  },

  async revokeAllSessions(userId: string) {
    const expiresIn = process.env.JWT_EXPIRES_IN || '1h';
    const maxLifetime = parseExpiresIn(expiresIn);
    await revokeAllUserTokens(userId, maxLifetime);
    logger.info({ userId }, 'All sessions revoked');
  },

  async forgotPassword(email: string) {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${process.env.FRONTEND_URL}/reset-password`,
    });
    if (error) logger.warn('Password reset request failed');
    else logger.info('Password reset email sent');
  },

  async resetPassword(password: string) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.updateUser({ password });

    if (error) {
      return {
        error: {
          status: 400,
          message: 'Invalid or expired reset token. Please request a new password reset.',
          code: 'RESET_FAILED',
        },
      };
    }

    logger.info({ userId: data.user?.id }, 'Password reset successful');
    return { data: { userId: data.user?.id } };
  },

  async verifyEmail(tokenHash: string) {
    const supabase = await getSupabaseClient();
    const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'email' });

    if (error) {
      return {
        error: {
          status: 400,
          message:
            'Invalid or expired verification token. Please request a new verification email.',
          code: 'VERIFICATION_FAILED',
        },
      };
    }

    logger.info({ userId: data.user?.id }, 'Email verified');
    return {
      data: {
        session: data.session,
        user: { id: data.user?.id, email: data.user?.email, name: data.user?.user_metadata?.name },
      },
    };
  },

  async changePassword(user: any, dto: ChangePasswordDto) {
    const supabase = await getSupabaseClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: dto.currentPassword,
    });

    if (signInError) {
      return {
        error: { status: 400, message: 'Current password is incorrect', code: 'INVALID_PASSWORD' },
      };
    }

    const adminClient = await getSupabaseAdminClient();
    const { error: updateError } = await adminClient.auth.admin.updateUserById(user.id, {
      password: dto.newPassword,
    });

    if (updateError) {
      logger.error('Password update failed');
      return { error: { status: 400, message: updateError.message, code: 'UPDATE_FAILED' } };
    }

    await this.revokeAllSessions(user.id);

    eventBus
      .publish(DomainEvents.PASSWORD_CHANGED, {
        userId: user.id,
        email: user.email,
        name: user.metadata?.name,
      })
      .catch(() => {});

    return {
      data: { message: 'Password changed successfully. Other sessions have been revoked.' },
    };
  },

  async updateProfile(userId: string, data: { name?: string }) {
    const adminClient = await getSupabaseAdminClient();
    const updates: Record<string, unknown> = {};
    if (data.name) updates.user_metadata = { name: data.name };

    const { error } = await adminClient.auth.admin.updateUserById(userId, updates);
    if (error) {
      return { error: { status: 400, message: error.message, code: 'UPDATE_FAILED' } };
    }

    // Also update local users table if it exists
    try {
      await authRepository.updateUserName(userId, data.name!);
    } catch {
      // Non-fatal — Supabase is the source of truth
    }

    return { data: { message: 'Profile updated successfully' } };
  },

  async validateEmailAddress(email: string) {
    return validateEmail(email);
  },

  async resendVerification(email: string) {
    const supabase = await getSupabaseClient();
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: `${process.env.FRONTEND_URL}/verify-email` },
    });
    if (error) logger.warn({ code: error.code }, 'Resend verification failed');
    else logger.info({ email }, 'Verification email resent');
  },

  async provisionUser(userId: string, email: string, name?: string): Promise<string> {
    const displayName = name || email.split('@')[0];
    const orgSlug =
      email
        .split('@')[0]!
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '-') +
      '-' +
      userId.slice(0, 8);
    const orgName = displayName + "'s Organization";

    await authRepository.upsertUser(userId, email, displayName);

    const existingOrgId = await authRepository.findUserOrganization(userId);
    if (existingOrgId) return existingOrgId;

    const organizationId = await authRepository.createOrganization(orgName, orgSlug, email);
    await authRepository.addOrganizationMember(organizationId, userId, 'owner');
    await authRepository.updateUserOrganization(userId, organizationId);
    await authRepository.bootstrapOnboarding(organizationId, userId);
    await authRepository.bootstrapVerification(organizationId);

    logger.info({ userId, organizationId }, 'User provisioned');
    return organizationId;
  },
};
