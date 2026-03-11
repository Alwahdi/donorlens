-- File uploads table
CREATE TABLE uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id),
  uploaded_by UUID NOT NULL,

  original_filename TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  thumbnail_key TEXT,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,

  purpose TEXT,
  entity_id UUID,

  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

CREATE INDEX idx_uploads_org ON uploads(organization_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_uploads_purpose ON uploads(purpose, entity_id) WHERE deleted_at IS NULL;
