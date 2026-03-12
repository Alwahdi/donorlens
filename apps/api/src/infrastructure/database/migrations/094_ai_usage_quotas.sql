-- AI usage tracking and quota enforcement
CREATE TABLE IF NOT EXISTS ai_usage_quotas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  period_type VARCHAR(10) NOT NULL CHECK (period_type IN ('daily', 'monthly')),
  period_start DATE NOT NULL,
  tokens_used BIGINT NOT NULL DEFAULT 0,
  requests_count INTEGER NOT NULL DEFAULT 0,
  token_limit BIGINT, -- NULL means use default
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, user_id, period_type, period_start)
);

CREATE INDEX idx_ai_usage_quotas_lookup
  ON ai_usage_quotas(organization_id, user_id, period_type, period_start);

-- Org-level monthly aggregate (for org-wide caps)
CREATE TABLE IF NOT EXISTS ai_org_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  period_start DATE NOT NULL,
  tokens_used BIGINT NOT NULL DEFAULT 0,
  requests_count INTEGER NOT NULL DEFAULT 0,
  cost_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
  token_limit BIGINT, -- NULL means use default
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(organization_id, period_start)
);

CREATE INDEX idx_ai_org_usage_lookup
  ON ai_org_usage(organization_id, period_start);
