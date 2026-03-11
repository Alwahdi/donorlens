-- Migration: SSO/SAML Enterprise Configuration
-- Description: Extends SSO support with SAML provider type, multiple configs per org, and session tracking

-- Add SAML-specific columns and support multiple configs per org
ALTER TABLE sso_configurations
  DROP CONSTRAINT IF EXISTS sso_configurations_organization_id_key,
  ADD COLUMN IF NOT EXISTS provider_type TEXT NOT NULL DEFAULT 'oidc' CHECK (provider_type IN ('saml', 'oidc')),
  ADD COLUMN IF NOT EXISTS metadata_url TEXT,
  ADD COLUMN IF NOT EXISTS entity_id TEXT,
  ADD COLUMN IF NOT EXISTS acs_url TEXT,
  ADD COLUMN IF NOT EXISTS certificate TEXT,
  ADD COLUMN IF NOT EXISTS allow_jit_provisioning BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS client_secret_encrypted TEXT;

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
