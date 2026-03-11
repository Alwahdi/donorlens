CREATE TABLE IF NOT EXISTS donix_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  alert_type TEXT NOT NULL CHECK (alert_type IN ('anomaly', 'opportunity', 'anniversary', 'milestone')),
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  entity_type TEXT,
  entity_id UUID,
  suggested_action JSONB,
  is_read BOOLEAN NOT NULL DEFAULT false,
  is_dismissed BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_donix_alerts_org_unread ON donix_alerts(organization_id, is_read, is_dismissed) WHERE NOT is_dismissed;
CREATE INDEX IF NOT EXISTS idx_donix_alerts_created ON donix_alerts(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_donix_alerts_entity ON donix_alerts(entity_type, entity_id);
