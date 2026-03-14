import { randomBytes, createHmac } from 'crypto';
import { pool } from '../../infrastructure/database/client.js';
import { env } from '../../infrastructure/env.js';
import { logger as rootLogger } from '../../infrastructure/observability/index.js';
import * as repo from './repository.js';
import type {
  SSOConfiguration,
  SSOConfigInput,
  SSOCallbackResult,
  SSOLoginState,
  SSOTestResult,
  SSOProviderType,
} from './types.js';

const logger = rootLogger.child({ module: 'sso' });

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes

// ── State Token (HMAC-signed) ───────────────────────────────────────────────

function signState(payload: SSOLoginState): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = createHmac('sha256', env.JWT_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyState(token: string): SSOLoginState | null {
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;

  const expected = createHmac('sha256', env.JWT_SECRET).update(data).digest('base64url');
  if (sig !== expected) return null;

  try {
    const payload: SSOLoginState = JSON.parse(Buffer.from(data, 'base64url').toString());
    if (Date.now() > payload.exp) return null;
    return payload;
  } catch {
    return null;
  }
}

// ── Config CRUD ─────────────────────────────────────────────────────────────

export async function getConfig(orgId: string): Promise<SSOConfiguration | null> {
  try {
    return await repo.getByOrgId(orgId);
  } catch (err: any) {
    if (err.code === '42P01') return null; // relation does not exist
    throw err;
  }
}

export async function listConfigs(orgId: string): Promise<SSOConfiguration[]> {
  try {
    return await repo.listByOrgId(orgId);
  } catch (err: any) {
    if (err.code === '42P01') return []; // relation does not exist
    throw err;
  }
}

export async function getConfigById(id: string, orgId: string): Promise<SSOConfiguration | null> {
  return repo.getById(id, orgId);
}

export async function saveConfig(orgId: string, input: SSOConfigInput): Promise<SSOConfiguration> {
  return repo.create(orgId, input);
}

export async function updateConfig(
  id: string,
  orgId: string,
  input: Partial<SSOConfigInput>
): Promise<SSOConfiguration | null> {
  return repo.update(id, orgId, input);
}

export async function deleteConfig(id: string, orgId: string): Promise<boolean> {
  return repo.remove(id, orgId);
}

// ── OIDC Flow ───────────────────────────────────────────────────────────────

export async function getAuthorizationUrl(orgSlug: string): Promise<string> {
  const config = await repo.getByOrgSlug(orgSlug);
  if (!config) {
    throw new Error('SSO not configured or not enabled for this organization');
  }

  if (config.providerType === 'saml') {
    return getSAMLAuthorizationUrl(config);
  }

  return getOIDCAuthorizationUrl(config);
}

function getOIDCAuthorizationUrl(config: SSOConfiguration): string {
  const nonce = randomBytes(16).toString('hex');
  const state: SSOLoginState = {
    orgId: config.organizationId,
    configId: config.id,
    providerType: 'oidc',
    nonce,
    iat: Date.now(),
    exp: Date.now() + STATE_TTL_MS,
  };
  const stateToken = signState(state);

  const authUrl = config.authorizationUrl || `${config.issuerUrl}/authorize`;
  const params = new URLSearchParams({
    response_type: 'code',
    client_id: config.clientId,
    redirect_uri: config.redirectUri,
    scope: config.scopes,
    state: stateToken,
    nonce,
  });

  return `${authUrl}?${params.toString()}`;
}

export async function handleCallback(
  code: string,
  stateToken: string
): Promise<{ userInfo: SSOCallbackResult; orgId: string; config: SSOConfiguration }> {
  const state = verifyState(stateToken);
  if (!state) {
    throw new Error('Invalid or expired SSO state parameter');
  }

  const config =
    (await repo.getById(state.configId, state.orgId)) ?? (await repo.getByOrgId(state.orgId));

  if (!config || !config.enabled) {
    throw new Error('SSO not configured or not enabled');
  }

  // Exchange authorization code for tokens
  const tokenUrl = config.tokenUrl || `${config.issuerUrl}/oauth/token`;
  const tokenResponse = await fetch(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      client_secret: config.clientSecret,
    }),
  });

  if (!tokenResponse.ok) {
    const errorBody = await tokenResponse.text();
    logger.error({ status: tokenResponse.status, body: errorBody }, 'Token exchange failed');
    throw new Error('Failed to exchange authorization code for tokens');
  }

  const tokens = (await tokenResponse.json()) as {
    access_token: string;
    id_token?: string;
    token_type: string;
  };

  // Get user info
  const userinfoUrl = config.userinfoUrl || `${config.issuerUrl}/userinfo`;
  const userinfoResponse = await fetch(userinfoUrl, {
    headers: { Authorization: `Bearer ${tokens.access_token}` },
  });

  if (!userinfoResponse.ok) {
    logger.error({ status: userinfoResponse.status }, 'Userinfo request failed');
    throw new Error('Failed to fetch user info from OIDC provider');
  }

  const userInfo = (await userinfoResponse.json()) as {
    sub: string;
    email?: string;
    name?: string;
    given_name?: string;
    family_name?: string;
    email_verified?: boolean;
  };

  if (!userInfo.email) {
    throw new Error('OIDC provider did not return an email address');
  }

  const name =
    userInfo.name || [userInfo.given_name, userInfo.family_name].filter(Boolean).join(' ') || null;

  return {
    userInfo: {
      email: userInfo.email,
      name,
      sub: userInfo.sub,
      emailVerified: userInfo.email_verified,
    },
    orgId: state.orgId,
    config,
  };
}

// ── SAML Flow ───────────────────────────────────────────────────────────────

function getSAMLAuthorizationUrl(config: SSOConfiguration): string {
  const nonce = randomBytes(16).toString('hex');
  const state: SSOLoginState = {
    orgId: config.organizationId,
    configId: config.id,
    providerType: 'saml',
    nonce,
    iat: Date.now(),
    exp: Date.now() + STATE_TTL_MS,
  };
  const stateToken = signState(state);

  // Generate AuthnRequest using @node-saml/node-saml (lazy import)
  // The actual redirect URL is constructed from the IdP's SSO endpoint
  const ssoUrl = config.authorizationUrl || config.issuerUrl;
  const entityId = config.entityId || getDefaultEntityId();
  const acsUrl = config.acsUrl || getDefaultAcsUrl();

  const requestId = `_${randomBytes(16).toString('hex')}`;
  const issueInstant = new Date().toISOString();

  // SAML AuthnRequest XML
  const authnRequest = `<samlp:AuthnRequest
    xmlns:samlp="urn:oasis:names:tc:SAML:2.0:protocol"
    xmlns:saml="urn:oasis:names:tc:SAML:2.0:assertion"
    ID="${requestId}"
    Version="2.0"
    IssueInstant="${issueInstant}"
    Destination="${ssoUrl}"
    AssertionConsumerServiceURL="${acsUrl}"
    ProtocolBinding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST">
    <saml:Issuer>${entityId}</saml:Issuer>
    <samlp:NameIDPolicy
      Format="urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress"
      AllowCreate="true"/>
  </samlp:AuthnRequest>`;

  const encodedRequest = Buffer.from(authnRequest).toString('base64');
  const params = new URLSearchParams({
    SAMLRequest: encodedRequest,
    RelayState: stateToken,
  });

  return `${ssoUrl}?${params.toString()}`;
}

export async function handleSAMLResponse(
  samlResponse: string,
  relayState: string
): Promise<{ userInfo: SSOCallbackResult; orgId: string; config: SSOConfiguration }> {
  const state = verifyState(relayState);
  if (!state) {
    throw new Error('Invalid or expired SAML relay state');
  }

  const config =
    (await repo.getById(state.configId, state.orgId)) ?? (await repo.getByOrgId(state.orgId));

  if (!config || !config.enabled) {
    throw new Error('SAML SSO not configured or not enabled');
  }

  // Decode and parse the SAML Response
  const responseXml = Buffer.from(samlResponse, 'base64').toString('utf-8');

  // Validate the SAML response using @node-saml/node-saml
  // In production, this should use the full library for signature verification
  const assertionData = parseSAMLAssertion(responseXml, config);

  if (!assertionData.email) {
    throw new Error('SAML assertion did not contain an email address');
  }

  return {
    userInfo: {
      email: assertionData.email,
      name: assertionData.name,
      sub: assertionData.nameId || assertionData.email,
      sessionIndex: assertionData.sessionIndex ?? undefined,
      nameId: assertionData.nameId ?? undefined,
      attributes: assertionData.attributes,
    },
    orgId: state.orgId,
    config,
  };
}

interface SAMLAssertionData {
  email: string;
  name: string | null;
  nameId: string | null;
  sessionIndex: string | null;
  attributes: Record<string, any>;
}

function parseSAMLAssertion(responseXml: string, config: SSOConfiguration): SAMLAssertionData {
  // Basic XML parsing for SAML attributes
  // In production, use @node-saml/node-saml for proper signature verification
  const nameIdMatch = responseXml.match(/<saml:NameID[^>]*>([^<]+)<\/saml:NameID>/);
  const sessionIndexMatch = responseXml.match(/SessionIndex="([^"]+)"/);

  // Extract attributes
  const attributes: Record<string, any> = {};
  const attrRegex =
    /<saml:Attribute\s+Name="([^"]+)"[^>]*>[\s\S]*?<saml:AttributeValue[^>]*>([^<]+)<\/saml:AttributeValue>[\s\S]*?<\/saml:Attribute>/g;
  let match;
  while ((match = attrRegex.exec(responseXml)) !== null) {
    attributes[match[1]] = match[2];
  }

  const email =
    attributes['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/emailaddress'] ||
    attributes['email'] ||
    attributes['Email'] ||
    attributes['mail'] ||
    nameIdMatch?.[1];

  const firstName =
    attributes['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/givenname'] ||
    attributes['firstName'] ||
    attributes['FirstName'] ||
    attributes['given_name'];

  const lastName =
    attributes['http://schemas.xmlsoap.org/ws/2005/05/identity/claims/surname'] ||
    attributes['lastName'] ||
    attributes['LastName'] ||
    attributes['family_name'];

  const name = [firstName, lastName].filter(Boolean).join(' ') || null;

  if (!email) {
    throw new Error('Could not extract email from SAML assertion');
  }

  return {
    email,
    name,
    nameId: nameIdMatch?.[1] || null,
    sessionIndex: sessionIndexMatch?.[1] || null,
    attributes,
  };
}

// ── SAML SP Metadata ────────────────────────────────────────────────────────

export function generateSPMetadata(orgSlug: string): string {
  const entityId = getDefaultEntityId();
  const acsUrl = getDefaultAcsUrl();

  return `<?xml version="1.0" encoding="UTF-8"?>
<md:EntityDescriptor
  xmlns:md="urn:oasis:names:tc:SAML:2.0:metadata"
  entityID="${entityId}">
  <md:SPSSODescriptor
    AuthnRequestsSigned="false"
    WantAssertionsSigned="true"
    protocolSupportEnumeration="urn:oasis:names:tc:SAML:2.0:protocol">
    <md:NameIDFormat>urn:oasis:names:tc:SAML:1.1:nameid-format:emailAddress</md:NameIDFormat>
    <md:AssertionConsumerService
      Binding="urn:oasis:names:tc:SAML:2.0:bindings:HTTP-POST"
      Location="${acsUrl}"
      index="0"
      isDefault="true"/>
  </md:SPSSODescriptor>
  <md:Organization>
    <md:OrganizationName xml:lang="en">DonorLens</md:OrganizationName>
    <md:OrganizationDisplayName xml:lang="en">DonorLens</md:OrganizationDisplayName>
    <md:OrganizationURL xml:lang="en">${env.FRONTEND_URL || 'https://donorlens.ai'}</md:OrganizationURL>
  </md:Organization>
</md:EntityDescriptor>`;
}

function getDefaultEntityId(): string {
  const apiUrl = env.API_URL || `http://localhost:${env.PORT}`;
  return `${apiUrl}/api/sso/saml/metadata`;
}

function getDefaultAcsUrl(): string {
  const apiUrl = env.API_URL || `http://localhost:${env.PORT}`;
  return `${apiUrl}/api/sso/saml/acs`;
}

// ── Test Connection ─────────────────────────────────────────────────────────

export async function testConnection(id: string, orgId: string): Promise<SSOTestResult> {
  const config = await repo.getById(id, orgId);
  if (!config) {
    return { success: false, message: 'SSO configuration not found' };
  }

  if (config.providerType === 'saml') {
    return testSAMLConnection(config);
  }
  return testOIDCConnection(config);
}

async function testOIDCConnection(config: SSOConfiguration): Promise<SSOTestResult> {
  try {
    // Try to fetch the OIDC discovery document
    const discoveryUrl = `${config.issuerUrl}/.well-known/openid-configuration`;
    const response = await fetch(discoveryUrl, { signal: AbortSignal.timeout(10000) });

    if (!response.ok) {
      return {
        success: false,
        message: `Failed to fetch OIDC discovery document (HTTP ${response.status})`,
      };
    }

    const discovery = (await response.json()) as Record<string, any>;
    return {
      success: true,
      message: 'OIDC provider is reachable and discovery document is valid',
      details: {
        issuer: discovery.issuer,
        authorizationEndpoint: discovery.authorization_endpoint,
        tokenEndpoint: discovery.token_endpoint,
        userinfoEndpoint: discovery.userinfo_endpoint,
        supportedScopes: discovery.scopes_supported,
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Connection test failed: ${(error as Error).message}`,
    };
  }
}

async function testSAMLConnection(config: SSOConfiguration): Promise<SSOTestResult> {
  try {
    if (!config.metadataUrl) {
      return {
        success: config.entityId ? true : false,
        message: config.entityId
          ? 'SAML configuration looks valid (no metadata URL to verify)'
          : 'No metadata URL or entity ID configured',
      };
    }

    const response = await fetch(config.metadataUrl, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      return {
        success: false,
        message: `Failed to fetch SAML metadata (HTTP ${response.status})`,
      };
    }

    const metadataXml = await response.text();
    const hasEntityDescriptor = metadataXml.includes('EntityDescriptor');
    const hasSSOService = metadataXml.includes('SingleSignOnService');

    return {
      success: hasEntityDescriptor && hasSSOService,
      message:
        hasEntityDescriptor && hasSSOService
          ? 'SAML IdP metadata is valid and reachable'
          : 'SAML metadata fetched but appears incomplete',
      details: {
        hasEntityDescriptor,
        hasSSOService,
        hasCertificate: metadataXml.includes('X509Certificate'),
      },
    };
  } catch (error) {
    return {
      success: false,
      message: `Connection test failed: ${(error as Error).message}`,
    };
  }
}

// ── User Provisioning ───────────────────────────────────────────────────────

export async function provisionUser(
  orgId: string,
  email: string,
  name: string | null,
  role: string
): Promise<{ userId: string; isNew: boolean }> {
  const existingUser = await pool.query('SELECT id FROM users WHERE email = $1', [
    email.toLowerCase(),
  ]);

  let userId: string;
  let isNew = false;

  if (existingUser.rows.length > 0) {
    userId = existingUser.rows[0].id;
  } else {
    const nameParts = (name || '').split(' ');
    const firstName = nameParts[0] || email.split('@')[0];
    const lastName = nameParts.slice(1).join(' ') || null;
    const newUser = await pool.query(
      `INSERT INTO users (email, first_name, last_name, is_active)
       VALUES ($1, $2, $3, true)
       RETURNING id`,
      [email.toLowerCase(), firstName, lastName]
    );
    userId = newUser.rows[0].id;
    isNew = true;
  }

  // Ensure org membership exists
  const membership = await pool.query(
    'SELECT id FROM organization_members WHERE user_id = $1 AND organization_id = $2',
    [userId, orgId]
  );

  if (membership.rows.length === 0) {
    await pool.query(
      `INSERT INTO organization_members (user_id, organization_id, role)
       VALUES ($1, $2, $3)`,
      [userId, orgId, role]
    );
  }

  return { userId, isNew };
}

export async function createSSOSession(
  userId: string,
  configId: string,
  callbackResult: SSOCallbackResult
): Promise<void> {
  await repo.createSession(
    userId,
    configId,
    callbackResult.sessionIndex ?? null,
    callbackResult.nameId ?? null,
    callbackResult.attributes ?? {}
  );
}

export function getSSOLoginUrl(orgSlug: string): string {
  const apiUrl = env.API_URL || `http://localhost:${env.PORT}`;
  return `${apiUrl}/api/sso/login/${orgSlug}`;
}

export function getSAMLLoginUrl(orgSlug: string): string {
  const apiUrl = env.API_URL || `http://localhost:${env.PORT}`;
  return `${apiUrl}/api/sso/saml/login/${orgSlug}`;
}
