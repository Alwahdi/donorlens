-- Migration: SSO/SAML Enterprise Configuration
-- Description: Creates SSO configuration and session tables

CREATE TABLE IF NOT EXISTS sso_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  provider TEXT NOT NULL DEFAULT 'generic',
  provider_type TEXT NOT NULL DEFAULT 'oidc' CHECK (provider_type IN ('saml', 'oidc')),
  display_name TEXT,
  client_id TEXT,
  client_secret TEXT,
  client_secret_encrypted TEXT,
  issuer_url TEXT,
  authorization_url TEXT,
  token_url TEXT,
  userinfo_url TEXT,
  redirect_uri TEXT,
  scopes TEXT DEFAULT 'openid email profile',
  metadata_url TEXT,
  entity_id TEXT,
  acs_url TEXT,
  certificate TEXT,
  auto_provision BOOLEAN NOT NULL DEFAULT true,
  allow_jit_provisioning BOOLEAN NOT NULL DEFAULT true,
  default_role TEXT NOT NULL DEFAULT 'member',
  enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Unique constraint: one config per org per provider_type
CREATE UNIQUE INDEX IF NOT EXISTS idx_sso_configurations_org_provider_type
  ON sso_configurations(organization_id, provider_type);

-- SSO sessions for tracking IdP sessions (SAML session index, etc.)
CREATE TABLE IF NOT EXISTS sso_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sso_configuration_id UUID NOT NULL REFERENCES sso_configurations(id) ON DELETE CASCADE,
  session_index TEXT,
  name_id TEXT,
  attributes JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '8 hours'
);

CREATE INDEX IF NOT EXISTS idx_sso_sessions_user ON sso_sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sso_sessions_config ON sso_sessions(sso_configuration_id);
CREATE INDEX IF NOT EXISTS idx_sso_sessions_expires ON sso_sessions(expires_at);
