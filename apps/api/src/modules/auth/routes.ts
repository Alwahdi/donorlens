import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { authRateLimitConfig } from '../../infrastructure/http/rate-limit.js';
import { logger as rootLogger } from '../../infrastructure/observability/index.js';
import { verifyTurnstile } from '../../infrastructure/security/turnstile.js';
import {
  authService,
  setAuthCookies,
  clearAuthCookies,
  parseCookies,
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
} from './service.js';
import {
  loginSchema,
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  verifyEmailSchema,
  changePasswordSchema,
  validateEmailSchema,
  resendVerificationSchema,
  updateProfileSchema,
} from './validation.js';

const logger = rootLogger.child({ module: 'auth' });

const rateLimited = { config: { rateLimit: authRateLimitConfig } };
const rateLimitedWithTurnstile = {
  preHandler: [verifyTurnstile],
  config: { rateLimit: authRateLimitConfig },
};
const authenticated = { preHandler: [requireAuth] };
const authenticatedRateLimited = {
  preHandler: [requireAuth],
  config: { rateLimit: authRateLimitConfig },
};

export async function authRoutes(app: FastifyInstance): Promise<void> {
  // POST /api/auth/register
  app.post(
    '/api/auth/register',
    rateLimitedWithTurnstile,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = registerSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        const result = await authService.register(parsed.data);
        if (result.error) {
          return reply.status(result.error.status).send({
            error: result.error.status === 422 ? 'Invalid email' : 'Registration failed',
            message: result.error.message,
            code: result.error.code,
          });
        }
        return reply.status(201).send({
          data: {
            message: 'Account created! Please check your email to verify your account.',
            redirectTo: '/verify-email',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Registration error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Registration failed' });
      }
    }
  );

  // POST /api/auth/login
  app.post(
    '/api/auth/login',
    rateLimitedWithTurnstile,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = loginSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        const result = await authService.login(parsed.data.email, parsed.data.password);
        if (result.error) {
          return reply.status(result.error.status).send({
            error: { message: result.error.message, code: result.error.code },
          });
        }

        const { session, user } = result.data!;
        setAuthCookies(reply, session.access_token, session.refresh_token, session.expires_in);

        return reply.send({
          data: {
            accessToken: session.access_token,
            refreshToken: session.refresh_token,
            expiresIn: session.expires_in,
            tokenType: 'Bearer',
            user,
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Login error');
        return reply
          .status(500)
          .send({ error: { message: 'Internal server error', code: 'INTERNAL_ERROR' } });
      }
    }
  );

  // POST /api/auth/logout
  app.post(
    '/api/auth/logout',
    authenticated,
    async (request: FastifyRequest, reply: FastifyReply) => {
      try {
        const cookies = parseCookies(request.headers.cookie);
        const token =
          cookies[ACCESS_TOKEN_COOKIE] || request.headers.authorization?.replace('Bearer ', '');
        await authService.logout(token);
        clearAuthCookies(reply);
        return reply.status(204).send();
      } catch (error) {
        logger.error({ err: error }, 'Logout error');
        clearAuthCookies(reply);
        return reply.status(204).send();
      }
    }
  );

  // GET /api/auth/me
  app.get('/api/auth/me', authenticated, async (request: FastifyRequest, reply: FastifyReply) => {
    const user = request.user as any;
    if (!user) {
      return reply.status(401).send({ error: 'Not authenticated', code: 'NOT_AUTHENTICATED' });
    }
    const data = await authService.getMe(user);
    return reply.send({ data });
  });

  // PATCH /api/auth/profile
  app.patch(
    '/api/auth/profile',
    authenticated,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;
      if (!user) {
        return reply.status(401).send({ error: 'Not authenticated' });
      }
      const parsed = updateProfileSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(422).send({ error: 'Validation failed', details: parsed.error.errors });
      }
      try {
        const result = await authService.updateProfile(user.id, parsed.data);
        if (result.error) {
          return reply
            .status(result.error.status)
            .send({ error: result.error.message, code: result.error.code });
        }
        return reply.send({ data: result.data });
      } catch (error) {
        logger.error({ err: error }, 'Update profile error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Profile update failed' });
      }
    }
  );

  // POST /api/auth/refresh
  app.post('/api/auth/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    const body = (request.body ?? {}) as Record<string, unknown>;
    const bodyRefreshToken = typeof body.refreshToken === 'string' ? body.refreshToken : undefined;
    const cookies = parseCookies(request.headers.cookie);
    const refreshToken = cookies[REFRESH_TOKEN_COOKIE] || bodyRefreshToken;

    if (!refreshToken) {
      return reply
        .status(400)
        .send({ error: 'Refresh token required', code: 'MISSING_REFRESH_TOKEN' });
    }

    try {
      const result = await authService.refreshSession(refreshToken);
      if (result.error) {
        clearAuthCookies(reply);
        return reply.status(result.error.status).send({
          error: 'Token refresh failed',
          message: result.error.message,
          code: result.error.code,
        });
      }

      const { session } = result.data!;
      setAuthCookies(reply, session.access_token, session.refresh_token, session.expires_in);

      return reply.send({
        data: {
          accessToken: session.access_token,
          refreshToken: session.refresh_token,
          expiresIn: session.expires_in,
          tokenType: 'Bearer',
        },
      });
    } catch (error) {
      logger.error({ err: error }, 'Token refresh error');
      return reply
        .status(500)
        .send({ error: 'Internal server error', message: 'Token refresh failed' });
    }
  });

  // POST /api/auth/revoke-all
  app.post(
    '/api/auth/revoke-all',
    authenticated,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;
      if (!user) {
        return reply.status(401).send({ error: 'Not authenticated', code: 'NOT_AUTHENTICATED' });
      }
      await authService.revokeAllSessions(user.id);
      clearAuthCookies(reply);
      return reply.send({
        data: { message: 'All sessions have been revoked. Please log in again.' },
      });
    }
  );

  // POST /api/auth/forgot-password
  app.post(
    '/api/auth/forgot-password',
    rateLimitedWithTurnstile,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = forgotPasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        await authService.forgotPassword(parsed.data.email);
        return reply.send({
          data: {
            message: 'If an account with that email exists, a password reset link has been sent.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Forgot password error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Failed to send password reset email' });
      }
    }
  );

  // POST /api/auth/reset-password
  app.post(
    '/api/auth/reset-password',
    rateLimited,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = resetPasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        const result = await authService.resetPassword(parsed.data.password);
        if (result.error) {
          return reply.status(result.error.status).send({
            error: 'Password reset failed',
            message: result.error.message,
            code: result.error.code,
          });
        }
        return reply.send({
          data: {
            message:
              'Password has been reset successfully. You can now log in with your new password.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Reset password error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Password reset failed' });
      }
    }
  );

  // POST /api/auth/verify-email
  app.post(
    '/api/auth/verify-email',
    rateLimited,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = verifyEmailSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        const result = await authService.verifyEmail(parsed.data.token);
        if (result.error) {
          return reply.status(result.error.status).send({
            error: 'Verification failed',
            message: result.error.message,
            code: result.error.code,
          });
        }

        if (result.data!.session) {
          setAuthCookies(
            reply,
            result.data!.session.access_token,
            result.data!.session.refresh_token,
            result.data!.session.expires_in
          );
        }

        return reply.send({
          data: { message: 'Email verified successfully', user: result.data!.user },
        });
      } catch (error) {
        logger.error({ err: error }, 'Verify email error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Email verification failed' });
      }
    }
  );

  // POST /api/auth/change-password
  app.post(
    '/api/auth/change-password',
    authenticatedRateLimited,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const user = request.user as any;
      if (!user) {
        return reply.status(401).send({ error: 'Not authenticated' });
      }

      const parsed = changePasswordSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      try {
        const result = await authService.changePassword(user, parsed.data);
        if (result.error) {
          return reply.status(result.error.status).send({
            error: result.error.message,
            code: result.error.code,
          });
        }
        return reply.send({ data: result.data });
      } catch (error) {
        logger.error({ err: error }, 'Change password error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Password change failed' });
      }
    }
  );

  // POST /api/auth/validate-email
  app.post(
    '/api/auth/validate-email',
    rateLimited,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = validateEmailSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.send({ data: { valid: false, reason: 'invalid_format' } });
      }
      const result = await authService.validateEmailAddress(parsed.data.email);
      return reply.send({ data: result });
    }
  );

  // POST /api/auth/resend-verification
  app.post(
    '/api/auth/resend-verification',
    rateLimited,
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parsed = resendVerificationSchema.safeParse(request.body);
      if (!parsed.success) {
        return reply.status(400).send({ error: 'Validation failed', details: parsed.error.errors });
      }

      const user = request.user as any;
      const email = parsed.data.email || user?.email;
      if (!email) {
        return reply
          .status(400)
          .send({ error: 'Email required', message: 'Please provide an email address' });
      }

      try {
        await authService.resendVerification(email);
        return reply.send({
          data: {
            message: 'If an account with that email exists, a verification email has been sent.',
          },
        });
      } catch (error) {
        logger.error({ err: error }, 'Resend verification error');
        return reply
          .status(500)
          .send({ error: 'Internal server error', message: 'Failed to resend verification email' });
      }
    }
  );
}
