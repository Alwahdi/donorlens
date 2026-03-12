-- Migration: SSO / OIDC Configurations
-- Description: Per-org SSO configuration for OIDC providers (Okta, Azure AD, Google Workspace)

CREATE TABLE IF NOT EXISTS sso_configurations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('oidc', 'okta', 'azure_ad', 'google')),
  display_name TEXT,
  client_id TEXT NOT NULL,
  client_secret TEXT NOT NULL,
  issuer_url TEXT NOT NULL,
  authorization_url TEXT,
  token_url TEXT,
  userinfo_url TEXT,
  redirect_uri TEXT NOT NULL,
  scopes TEXT NOT NULL DEFAULT 'openid email profile',
  auto_provision BOOLEAN NOT NULL DEFAULT true,
  default_role TEXT NOT NULL DEFAULT 'member',
  enabled BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_sso_configurations_org ON sso_configurations(organization_id);
