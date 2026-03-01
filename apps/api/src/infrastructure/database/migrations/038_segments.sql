CREATE TABLE segments (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  name            TEXT NOT NULL,
  description     TEXT,
  rules           JSONB NOT NULL DEFAULT '{"combinator":"and","rules":[]}',
  is_dynamic      BOOLEAN DEFAULT TRUE,
  contact_count   INTEGER DEFAULT 0,
  last_computed_at TIMESTAMPTZ,
  source          TEXT DEFAULT 'manual' CHECK (source IN ('manual','ai','automation')),
  created_by      UUID REFERENCES users(id),
  created_at      TIMESTAMPTZ DEFAULT NOW(),
  updated_at      TIMESTAMPTZ DEFAULT NOW(),
  deleted_at      TIMESTAMPTZ
);
CREATE INDEX idx_segments_org ON segments(organization_id) WHERE deleted_at IS NULL;

CREATE TABLE segment_members (
  segment_id UUID NOT NULL REFERENCES segments(id) ON DELETE CASCADE,
  contact_id UUID NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  added_at   TIMESTAMPTZ DEFAULT NOW(),
  PRIMARY KEY (segment_id, contact_id)
);
