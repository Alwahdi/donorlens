import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { requireAuth } from '../../infrastructure/auth/index.js';
import { requireTenantContext } from '../../infrastructure/tenant/context.js';
import { requirePermission } from '../../infrastructure/auth/rbac.js';
import { Permission } from '../../infrastructure/auth/permissions.js';
import { signToken } from '../../infrastructure/auth/jwt.js';
import { env } from '../../infrastructure/env.js';
import { sendSuccess, sendCreated, sendNotFound } from '../../infrastructure/http/response.js';
import { setAuthCookies } from '../auth/service.js';
import { ssoConfigSchema, updateSsoConfigSchema } from './validation.js';
import { logger as rootLogger } from '../../infrastructure/observability/index.js';
import * as service from './service.js';

const logger = rootLogger.child({ module: 'sso' });

export async function ssoRoutes(app: FastifyInstance): Promise<void> {
  // Register form-urlencoded parser for SAML ACS endpoint
  app.addContentTypeParser(
    'application/x-www-form-urlencoded',
    { parseAs: 'string' },
    (_req, body, done) => {
      try {
        const parsed: Record<string, string> = {};
        for (const pair of (body as string).split('&')) {
          const [key, value] = pair.split('=');
          if (key) parsed[decodeURIComponent(key)] = decodeURIComponent(value ?? '');
        }
        done(null, parsed);
      } catch (err) {
        done(err as Error, undefined);
      }
    }
  );

  // ── Admin Config Routes (require auth + org + permission) ────────────────

  app.get(
    '/api/sso/config',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const configs = await service.listConfigs(organizationId);
      const orgSlug = await getOrgSlug(organizationId);
      const masked = configs.map((c) => ({
        ...c,
        clientSecret: c.clientSecret ? maskSecret(c.clientSecret) : '',
        loginUrl:
          c.providerType === 'saml'
            ? service.getSAMLLoginUrl(orgSlug)
            : service.getSSOLoginUrl(orgSlug),
      }));
      return sendSuccess(reply, masked);
    }
  );

  app.post(
    '/api/sso/config',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const input = ssoConfigSchema.parse(request.body);
      const config = await service.saveConfig(organizationId, input);
      return sendCreated(reply, {
        ...config,
        clientSecret: maskSecret(config.clientSecret),
      });
    }
  );

  app.put(
    '/api/sso/config/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params;
      const input = updateSsoConfigSchema.parse(request.body);
      const config = await service.updateConfig(id, organizationId, input);
      if (!config) return sendNotFound(reply, 'SSO configuration not found');
      return sendSuccess(reply, {
        ...config,
        clientSecret: maskSecret(config.clientSecret),
      });
    }
  );

  app.delete(
    '/api/sso/config/:id',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params;
      await service.deleteConfig(id, organizationId);
      return sendSuccess(reply, { deleted: true });
    }
  );

  app.get(
    '/api/sso/config/:id/test',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const { id } = request.params;
      const result = await service.testConnection(id, organizationId);
      return sendSuccess(reply, result);
    }
  );

  // ── OIDC Public Routes ──────────────────────────────────────────────────

  app.get(
    '/api/sso/login/:orgSlug',
    async (request: FastifyRequest<{ Params: { orgSlug: string } }>, reply: FastifyReply) => {
      try {
        const { orgSlug } = request.params;
        const authUrl = await service.getAuthorizationUrl(orgSlug);
        return reply.redirect(authUrl, 302);
      } catch (error) {
        logger.error({ err: error }, 'SSO login redirect failed');
        return sendNotFound(reply, 'SSO not configured for this organization');
      }
    }
  );

  app.get(
    '/api/sso/callback',
    async (
      request: FastifyRequest<{
        Querystring: { code?: string; state?: string; error?: string };
      }>,
      reply: FastifyReply
    ) => {
      const frontendUrl = env.FRONTEND_URL || 'http://localhost:3000';

      try {
        const {
          code,
          state,
          error: oidcError,
        } = request.query as {
          code?: string;
          state?: string;
          error?: string;
        };

        if (oidcError) {
          logger.warn({ oidcError }, 'OIDC provider returned error');
          return reply.redirect(
            `${frontendUrl}/login?error=sso_denied&message=${encodeURIComponent(oidcError)}`,
            302
          );
        }

        if (!code || !state) {
          return reply.redirect(`${frontendUrl}/login?error=sso_invalid_callback`, 302);
        }

        const { userInfo, orgId, config } = await service.handleCallback(code, state);
        return handleSSOCompletion(reply, userInfo, orgId, config, frontendUrl);
      } catch (error) {
        logger.error({ err: error }, 'SSO callback failed');
        return reply.redirect(`${frontendUrl}/login?error=sso_failed`, 302);
      }
    }
  );

  // ── OIDC Provider-specific Login ────────────────────────────────────────

  app.get(
    '/api/sso/oidc/login/:orgSlug',
    async (request: FastifyRequest<{ Params: { orgSlug: string } }>, reply: FastifyReply) => {
      try {
        const { orgSlug } = request.params;
        const authUrl = await service.getAuthorizationUrl(orgSlug);
        return reply.redirect(authUrl, 302);
      } catch (error) {
        logger.error({ err: error }, 'OIDC login redirect failed');
        return sendNotFound(reply, 'OIDC SSO not configured for this organization');
      }
    }
  );

  app.get(
    '/api/sso/oidc/callback',
    async (
      request: FastifyRequest<{
        Querystring: { code?: string; state?: string; error?: string };
      }>,
      reply: FastifyReply
    ) => {
      const frontendUrl = env.FRONTEND_URL || 'http://localhost:3000';
      try {
        const {
          code,
          state,
          error: oidcError,
        } = request.query as {
          code?: string;
          state?: string;
          error?: string;
        };

        if (oidcError) {
          return reply.redirect(
            `${frontendUrl}/login?error=sso_denied&message=${encodeURIComponent(oidcError)}`,
            302
          );
        }

        if (!code || !state) {
          return reply.redirect(`${frontendUrl}/login?error=sso_invalid_callback`, 302);
        }

        const { userInfo, orgId, config } = await service.handleCallback(code, state);
        return handleSSOCompletion(reply, userInfo, orgId, config, frontendUrl);
      } catch (error) {
        logger.error({ err: error }, 'OIDC callback failed');
        return reply.redirect(`${frontendUrl}/login?error=sso_failed`, 302);
      }
    }
  );

  // ── SAML Routes ─────────────────────────────────────────────────────────

  app.get(
    '/api/sso/saml/login/:orgSlug',
    async (request: FastifyRequest<{ Params: { orgSlug: string } }>, reply: FastifyReply) => {
      try {
        const { orgSlug } = request.params;
        const authUrl = await service.getAuthorizationUrl(orgSlug);
        return reply.redirect(authUrl, 302);
      } catch (error) {
        logger.error({ err: error }, 'SAML login redirect failed');
        return sendNotFound(reply, 'SAML SSO not configured for this organization');
      }
    }
  );

  // SAML ACS (Assertion Consumer Service) — POST endpoint
  app.post('/api/sso/saml/acs', async (request: FastifyRequest, reply: FastifyReply) => {
    const frontendUrl = env.FRONTEND_URL || 'http://localhost:3000';

    try {
      const body = request.body as {
        SAMLResponse?: string;
        RelayState?: string;
      };

      if (!body.SAMLResponse || !body.RelayState) {
        return reply.redirect(`${frontendUrl}/login?error=saml_invalid_response`, 302);
      }

      const { userInfo, orgId, config } = await service.handleSAMLResponse(
        body.SAMLResponse,
        body.RelayState
      );

      return handleSSOCompletion(reply, userInfo, orgId, config, frontendUrl);
    } catch (error) {
      logger.error({ err: error }, 'SAML ACS callback failed');
      return reply.redirect(`${frontendUrl}/login?error=saml_failed`, 302);
    }
  });

  // SAML SP Metadata
  app.get(
    '/api/sso/metadata/:orgSlug',
    async (request: FastifyRequest<{ Params: { orgSlug: string } }>, reply: FastifyReply) => {
      const { orgSlug } = request.params;
      const metadata = service.generateSPMetadata(orgSlug);
      return reply.header('Content-Type', 'application/xml').send(metadata);
    }
  );

  // Also serve metadata at a fixed path
  app.get('/api/sso/saml/metadata', async (_request: FastifyRequest, reply: FastifyReply) => {
    const metadata = service.generateSPMetadata('default');
    return reply.header('Content-Type', 'application/xml').send(metadata);
  });

  // ── Backward compat: PUT /api/sso/config (upsert, no :id) ──────────────

  app.put(
    '/api/sso/config',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const input = ssoConfigSchema.parse(request.body);
      // Upsert: find existing config for this org, update or create
      const existing = await service.getConfig(organizationId);
      let config;
      if (existing) {
        config = await service.updateConfig(existing.id, organizationId, input);
      } else {
        config = await service.saveConfig(organizationId, input);
      }
      if (!config) return sendNotFound(reply, 'SSO configuration not found');
      const orgSlug = await getOrgSlug(organizationId);
      return sendSuccess(reply, {
        ...config,
        clientSecret: maskSecret(config.clientSecret),
        loginUrl:
          config.providerType === 'saml'
            ? service.getSAMLLoginUrl(orgSlug)
            : service.getSSOLoginUrl(orgSlug),
      });
    }
  );

  app.delete(
    '/api/sso/config',
    {
      preHandler: [
        requireAuth,
        requireTenantContext(),
        requirePermission(Permission.ORG_MANAGE_SETTINGS),
      ],
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { organizationId } = request.tenant!;
      const existing = await service.getConfig(organizationId);
      if (existing) {
        await service.deleteConfig(existing.id, organizationId);
      }
      return sendSuccess(reply, { deleted: true });
    }
  );
}

// ── Helpers ─────────────────────────────────────────────────────────────────

async function handleSSOCompletion(
  reply: FastifyReply,
  userInfo: {
    email: string;
    name: string | null;
    sessionIndex?: string;
    nameId?: string;
    attributes?: Record<string, any>;
  },
  orgId: string,
  config: {
    id: string;
    autoProvision: boolean;
    allowJitProvisioning: boolean;
    defaultRole: string;
    providerType: string;
  },
  frontendUrl: string
) {
  // Check provisioning rules
  if (!config.autoProvision && !config.allowJitProvisioning) {
    const { pool } = await import('../../infrastructure/database/client.js');
    const existing = await pool.query(
      `SELECT u.id FROM users u
       JOIN organization_members om ON om.user_id = u.id
       WHERE u.email = $1 AND om.organization_id = $2`,
      [userInfo.email.toLowerCase(), orgId]
    );
    if (existing.rows.length === 0) {
      return reply.redirect(
        `${frontendUrl}/login?error=sso_no_account&message=${encodeURIComponent(
          'Your account has not been provisioned. Contact your organization administrator.'
        )}`,
        302
      );
    }
  }

  const { userId } = await service.provisionUser(
    orgId,
    userInfo.email,
    userInfo.name,
    config.defaultRole
  );

  // Create SSO session for SAML (tracks session index for SLO)
  if (config.providerType === 'saml') {
    await service.createSSOSession(userId, config.id, {
      email: userInfo.email,
      name: userInfo.name,
      sub: userInfo.email,
      sessionIndex: userInfo.sessionIndex,
      nameId: userInfo.nameId,
      attributes: userInfo.attributes,
    });
  }

  // Sign tokens
  const accessToken = signToken(
    { sub: userId, email: userInfo.email, org_id: orgId },
    env.JWT_SECRET,
    {
      expiresInSeconds: 3600,
      issuer: env.JWT_ISSUER,
      audience: env.JWT_AUDIENCE,
    }
  );

  const refreshSecret = env.JWT_REFRESH_SECRET || env.JWT_SECRET;
  const refreshToken = signToken({ sub: userId, type: 'refresh' }, refreshSecret, {
    expiresInSeconds: 30 * 24 * 3600,
  });

  setAuthCookies(reply, accessToken, refreshToken, 3600);

  logger.info({ userId, orgId, email: userInfo.email }, 'SSO login successful');

  return reply.redirect(`${frontendUrl}/dashboard`, 302);
}

async function getOrgSlug(orgId: string): Promise<string> {
  const { pool } = await import('../../infrastructure/database/client.js');
  const result = await pool.query('SELECT slug FROM organizations WHERE id = $1', [orgId]);
  return result.rows[0]?.slug || orgId;
}

function maskSecret(secret: string): string {
  if (!secret) return '';
  return secret.slice(0, 4) + '****' + secret.slice(-4);
}
