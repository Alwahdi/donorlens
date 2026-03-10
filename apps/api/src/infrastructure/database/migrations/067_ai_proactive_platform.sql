-- AI Org Preferences (learned from feedback patterns)
CREATE TABLE IF NOT EXISTS ai_org_preferences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  preference_key TEXT NOT NULL,
  preference_value JSONB NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('feedback', 'manual', 'experiment')),
  confidence REAL NOT NULL DEFAULT 0.5,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(organization_id, preference_key)
);

-- Add suggested_action and confidence to existing ai_insights
ALTER TABLE ai_insights ADD COLUMN IF NOT EXISTS suggested_action JSONB;
ALTER TABLE ai_insights ADD COLUMN IF NOT EXISTS confidence REAL DEFAULT 0.5;
ALTER TABLE ai_insights ADD COLUMN IF NOT EXISTS auto_generated BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE ai_insights ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'general';

CREATE INDEX IF NOT EXISTS idx_ai_org_prefs_org ON ai_org_preferences(organization_id);
CREATE INDEX IF NOT EXISTS idx_ai_insights_auto ON ai_insights(organization_id, auto_generated, created_at DESC) WHERE is_dismissed = false;
CREATE INDEX IF NOT EXISTS idx_ai_insights_category ON ai_insights(organization_id, category, created_at DESC);
