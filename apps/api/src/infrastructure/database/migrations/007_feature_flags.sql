-- Feature Flags System
-- Enables/disables features per organization for A/B testing, gradual rollouts, kill switches

CREATE TABLE feature_flags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  flag_name VARCHAR(100) NOT NULL,
  description TEXT,
  enabled BOOLEAN DEFAULT false,
  organization_id UUID REFERENCES organizations(id) ON DELETE CASCADE, -- NULL = global flag
  rollout_percentage INTEGER DEFAULT 100 CHECK (rollout_percentage >= 0 AND rollout_percentage <= 100),
  metadata JSONB DEFAULT '{}', -- Additional config (variants, rules, etc.)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_feature_flags_name ON feature_flags(flag_name);
CREATE INDEX idx_feature_flags_org ON feature_flags(organization_id);
CREATE INDEX idx_feature_flags_enabled ON feature_flags(enabled) WHERE enabled = true;

-- Unique constraint: one flag per org (or global)
CREATE UNIQUE INDEX idx_feature_flags_unique
  ON feature_flags(flag_name, COALESCE(organization_id, '00000000-0000-0000-0000-000000000000'));

-- Seed common flags
INSERT INTO feature_flags (flag_name, description, enabled, organization_id, rollout_percentage) VALUES
  ('ai-assistant', 'AI-powered assistant chat', true, NULL, 100),
  ('ai-embeddings', 'AI semantic search with embeddings', true, NULL, 100),
  ('ai-insights', 'AI-generated donor insights', true, NULL, 100),
  ('smart-segmentation', 'AI-powered contact segmentation', true, NULL, 50),
  ('email-personalization', 'AI email personalization', false, NULL, 0),
  ('webhooks', 'Outbound webhooks', false, NULL, 0),
  ('advanced-analytics', 'Advanced analytics dashboard', true, NULL, 100),
  ('donor-portal', 'Public donor portal', true, NULL, 100),
  ('recurring-donations', 'Recurring donation support', true, NULL, 100),
  ('custom-branding', 'Custom branding and white-label', false, NULL, 0);

-- Comments
COMMENT ON TABLE feature_flags IS 'Feature flag system for gradual rollouts and A/B testing';
COMMENT ON COLUMN feature_flags.organization_id IS 'NULL = global flag for all organizations';
COMMENT ON COLUMN feature_flags.rollout_percentage IS 'Percentage of users to enable (0-100)';
