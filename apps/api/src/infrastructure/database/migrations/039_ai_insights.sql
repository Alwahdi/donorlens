DROP TABLE IF EXISTS ai_insights CASCADE;
CREATE TABLE ai_insights (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  type            TEXT NOT NULL CHECK (type IN ('lapsed_donor','upgrade_candidate','anomaly','engagement_drop','milestone','trend','recommendation')),
  title           TEXT NOT NULL,
  summary         TEXT NOT NULL,
  details         JSONB DEFAULT '{}',
  severity        TEXT DEFAULT 'info' CHECK (severity IN ('info','warning','critical','positive')),
  entity_type     TEXT,
  entity_id       UUID,
  is_read         BOOLEAN DEFAULT FALSE,
  is_dismissed    BOOLEAN DEFAULT FALSE,
  action_taken    BOOLEAN DEFAULT FALSE,
  expires_at      TIMESTAMPTZ,
  created_at      TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_insights_org ON ai_insights(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_insights_active ON ai_insights(organization_id) WHERE is_dismissed = FALSE AND is_read = FALSE;
