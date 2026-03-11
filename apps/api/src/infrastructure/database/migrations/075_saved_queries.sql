CREATE TABLE IF NOT EXISTS saved_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  name TEXT NOT NULL,
  natural_language TEXT NOT NULL,
  generated_sql TEXT NOT NULL,
  result_schema JSONB,
  visualization_hint TEXT CHECK (visualization_hint IN ('table', 'bar', 'line', 'pie', 'number')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_saved_queries_org ON saved_queries(organization_id);
CREATE INDEX IF NOT EXISTS idx_saved_queries_user ON saved_queries(organization_id, user_id);
