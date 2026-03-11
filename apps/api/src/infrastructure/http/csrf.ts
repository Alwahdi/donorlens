/**
 * CSRF Protection Middleware
 *
 * Implements the Double Submit Cookie pattern for CSRF protection.
 */

import type { FastifyRequest, FastifyReply } from 'fastify';
import { randomBytes } from 'crypto';

export const CSRF_COOKIE_NAME = 'dl_csrf_token';
export const CSRF_HEADER_NAME = 'x-csrf-token';

export interface CsrfConfig {
  excludePaths?: string[];
  cookieDomain?: string;
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

const DEFAULT_EXCLUDE = [
  '/api/payments/webhook',
  '/api/webhooks',
  '/api/public',
  '/public', // public campaign/event routes — no auth, no CSRF needed
  '/api/auth/login',
  '/api/auth/register',
  '/api/auth/refresh',
  '/api/early-access',
  '/api/sso/login',
  '/api/sso/callback',
  '/api/sso/saml/login',
  '/api/sso/saml/acs',
  '/api/sso/saml/metadata',
  '/api/sso/metadata',
  '/api/sso/oidc/login',
  '/api/sso/oidc/callback',
  '/health',
  '/stats',
  '/metrics',
  '/docs',
  '/swagger',
];

export function generateCsrfToken(): string {
  return randomBytes(32).toString('hex');
}

export function buildCsrfCookie(token: string, domain?: string, secure?: boolean): string {
  const useSecure = secure ?? process.env.NODE_ENV === 'production';
  const parts = [
    `${CSRF_COOKIE_NAME}=${token}`,
    'Path=/',
    `Max-Age=${60 * 60 * 24 * 30}`, // 30 days
  ];
  if (useSecure) {
    parts.push('Secure', domain ? 'SameSite=None' : 'SameSite=Lax');
  }
  if (domain) {
    parts.push(`Domain=${domain}`);
  }
  return parts.join('; ');
}

export function createCsrfMiddleware(
  config: CsrfConfig = {}
): (request: FastifyRequest, reply: FastifyReply) => Promise<void> {
  const excludePaths = [...DEFAULT_EXCLUDE, ...(config.excludePaths ?? [])];

  const isExcluded = (urlPath: string): boolean => {
    for (const prefix of excludePaths) {
      if (urlPath === prefix || urlPath.startsWith(prefix + '/')) {
        return true;
      }
    }
    return false;
  };

  return async (request: FastifyRequest, reply: FastifyReply): Promise<void> => {
    if (!MUTATION_METHODS.has(request.method)) return;

    const urlPath = request.url.split('?')[0]!;
    if (isExcluded(urlPath)) return;

    const cookieHeader = request.headers.cookie;
    let cookieToken: string | null = null;
    if (cookieHeader) {
      for (const part of cookieHeader.split(';')) {
        const [name, value] = part.trim().split('=');
        if (name === CSRF_COOKIE_NAME && value) {
          cookieToken = value;
          break;
        }
      }
    }

    if (!cookieToken) {
      const hasAuthCookie = cookieHeader?.includes('dl_access_token=');
      // Skip CSRF for API key auth (Bearer dlk_...) — no cookies involved
      const authHeader = request.headers.authorization;
      if (authHeader && authHeader.startsWith('Bearer dlk_')) return;
      if (!hasAuthCookie) {
        return;
      }
      return reply.status(403).send({
        error: { message: 'CSRF token missing', code: 'CSRF_TOKEN_MISSING' },
      });
    }

    const headerToken = request.headers[CSRF_HEADER_NAME];
    if (!headerToken || headerToken !== cookieToken) {
      return reply.status(403).send({
        error: { message: 'CSRF token invalid', code: 'CSRF_TOKEN_INVALID' },
      });
    }
  };
}
