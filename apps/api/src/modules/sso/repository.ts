import { pool } from '../../infrastructure/database/client.js';
import type { SSOConfiguration, SSOConfigInput, SSOSession, SSOProviderType } from './types.js';

function rowToConfig(row: any): SSOConfiguration {
  return {
    id: row.id,
    organizationId: row.organization_id,
    provider: row.provider,
    providerType: row.provider_type,
    displayName: row.display_name,
    clientId: row.client_id,
    clientSecret: row.client_secret,
    clientSecretEncrypted: row.client_secret_encrypted,
    issuerUrl: row.issuer_url,
    authorizationUrl: row.authorization_url,
    tokenUrl: row.token_url,
    userinfoUrl: row.userinfo_url,
    redirectUri: row.redirect_uri,
    scopes: row.scopes,
    metadataUrl: row.metadata_url,
    entityId: row.entity_id,
    acsUrl: row.acs_url,
    certificate: row.certificate,
    autoProvision: row.auto_provision,
    allowJitProvisioning: row.allow_jit_provisioning,
    defaultRole: row.default_role,
    enabled: row.enabled,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function rowToSession(row: any): SSOSession {
  return {
    id: row.id,
    userId: row.user_id,
    ssoConfigurationId: row.sso_configuration_id,
    sessionIndex: row.session_index,
    nameId: row.name_id,
    attributes: row.attributes,
    createdAt: row.created_at,
    expiresAt: row.expires_at,
  };
}

// ── SSO Configurations ──────────────────────────────────────────────────────

export async function getByOrgId(orgId: string): Promise<SSOConfiguration | null> {
  const result = await pool.query(
    'SELECT * FROM sso_configurations WHERE organization_id = $1 ORDER BY created_at ASC LIMIT 1',
    [orgId]
  );
  if (result.rows.length === 0) return null;
  return rowToConfig(result.rows[0]);
}

export async function listByOrgId(orgId: string): Promise<SSOConfiguration[]> {
  const result = await pool.query(
    'SELECT * FROM sso_configurations WHERE organization_id = $1 ORDER BY created_at ASC',
    [orgId]
  );
  return result.rows.map(rowToConfig);
}

export async function getById(id: string, orgId: string): Promise<SSOConfiguration | null> {
  const result = await pool.query(
    'SELECT * FROM sso_configurations WHERE id = $1 AND organization_id = $2',
    [id, orgId]
  );
  if (result.rows.length === 0) return null;
  return rowToConfig(result.rows[0]);
}

export async function getByOrgSlug(slug: string): Promise<SSOConfiguration | null> {
  const result = await pool.query(
    `SELECT sc.* FROM sso_configurations sc
     JOIN organizations o ON o.id = sc.organization_id
     WHERE o.slug = $1 AND sc.enabled = true
     ORDER BY sc.created_at ASC LIMIT 1`,
    [slug]
  );
  if (result.rows.length === 0) return null;
  return rowToConfig(result.rows[0]);
}

export async function getByOrgSlugAndType(
  slug: string,
  providerType: SSOProviderType
): Promise<SSOConfiguration | null> {
  const result = await pool.query(
    `SELECT sc.* FROM sso_configurations sc
     JOIN organizations o ON o.id = sc.organization_id
     WHERE o.slug = $1 AND sc.provider_type = $2 AND sc.enabled = true`,
    [slug, providerType]
  );
  if (result.rows.length === 0) return null;
  return rowToConfig(result.rows[0]);
}

export async function create(orgId: string, input: SSOConfigInput): Promise<SSOConfiguration> {
  const result = await pool.query(
    `INSERT INTO sso_configurations (
      organization_id, provider, provider_type, display_name, client_id, client_secret,
      issuer_url, authorization_url, token_url, userinfo_url,
      redirect_uri, scopes, metadata_url, entity_id, acs_url, certificate,
      auto_provision, allow_jit_provisioning, default_role, enabled
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
    RETURNING *`,
    [
      orgId,
      input.provider,
      input.providerType,
      input.displayName ?? null,
      input.clientId,
      input.clientSecret,
      input.issuerUrl,
      input.authorizationUrl ?? null,
      input.tokenUrl ?? null,
      input.userinfoUrl ?? null,
      input.redirectUri,
      input.scopes ?? 'openid email profile',
      input.metadataUrl ?? null,
      input.entityId ?? null,
      input.acsUrl ?? null,
      input.certificate ?? null,
      input.autoProvision ?? true,
      input.allowJitProvisioning ?? true,
      input.defaultRole ?? 'member',
      input.enabled ?? false,
    ]
  );
  return rowToConfig(result.rows[0]);
}

export async function update(
  id: string,
  orgId: string,
  input: Partial<SSOConfigInput>
): Promise<SSOConfiguration | null> {
  const fields: string[] = [];
  const values: any[] = [];
  let idx = 3;

  const fieldMap: Record<string, string> = {
    provider: 'provider',
    providerType: 'provider_type',
    displayName: 'display_name',
    clientId: 'client_id',
    clientSecret: 'client_secret',
    issuerUrl: 'issuer_url',
    authorizationUrl: 'authorization_url',
    tokenUrl: 'token_url',
    userinfoUrl: 'userinfo_url',
    redirectUri: 'redirect_uri',
    scopes: 'scopes',
    metadataUrl: 'metadata_url',
    entityId: 'entity_id',
    acsUrl: 'acs_url',
    certificate: 'certificate',
    autoProvision: 'auto_provision',
    allowJitProvisioning: 'allow_jit_provisioning',
    defaultRole: 'default_role',
    enabled: 'enabled',
  };

  for (const [key, column] of Object.entries(fieldMap)) {
    if ((input as any)[key] !== undefined) {
      fields.push(`${column} = $${idx}`);
      values.push((input as any)[key]);
      idx++;
    }
  }

  if (fields.length === 0) return getById(id, orgId);

  fields.push('updated_at = NOW()');

  const result = await pool.query(
    `UPDATE sso_configurations SET ${fields.join(', ')}
     WHERE id = $1 AND organization_id = $2
     RETURNING *`,
    [id, orgId, ...values]
  );

  if (result.rows.length === 0) return null;
  return rowToConfig(result.rows[0]);
}

export async function remove(id: string, orgId: string): Promise<boolean> {
  const result = await pool.query(
    'DELETE FROM sso_configurations WHERE id = $1 AND organization_id = $2',
    [id, orgId]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getOrgIdBySlug(slug: string): Promise<string | null> {
  const result = await pool.query('SELECT id FROM organizations WHERE slug = $1', [slug]);
  if (result.rows.length === 0) return null;
  return result.rows[0].id;
}

// ── SSO Sessions ────────────────────────────────────────────────────────────

export async function createSession(
  userId: string,
  configId: string,
  sessionIndex: string | null,
  nameId: string | null,
  attributes: Record<string, any> = {},
  expiresInHours = 8
): Promise<SSOSession> {
  const result = await pool.query(
    `INSERT INTO sso_sessions (user_id, sso_configuration_id, session_index, name_id, attributes, expires_at)
     VALUES ($1, $2, $3, $4, $5, NOW() + INTERVAL '1 hour' * $6)
     RETURNING *`,
    [userId, configId, sessionIndex, nameId, JSON.stringify(attributes), expiresInHours]
  );
  return rowToSession(result.rows[0]);
}

export async function getSessionByUserId(userId: string): Promise<SSOSession | null> {
  const result = await pool.query(
    'SELECT * FROM sso_sessions WHERE user_id = $1 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
    [userId]
  );
  if (result.rows.length === 0) return null;
  return rowToSession(result.rows[0]);
}

export async function deleteSessionsByUser(userId: string): Promise<void> {
  await pool.query('DELETE FROM sso_sessions WHERE user_id = $1', [userId]);
}

export async function cleanExpiredSessions(): Promise<number> {
  const result = await pool.query('DELETE FROM sso_sessions WHERE expires_at < NOW()');
  return result.rowCount ?? 0;
}
