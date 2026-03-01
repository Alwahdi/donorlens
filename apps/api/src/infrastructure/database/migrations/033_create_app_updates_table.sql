-- Migration: 033_create_app_updates_table
-- Description: Creates the table for storing application updates/changelogs.

CREATE TYPE app_update_type AS ENUM ('feature', 'improvement', 'fix', 'announcement');
CREATE TYPE app_update_status AS ENUM ('draft', 'published');

CREATE TABLE app_updates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version VARCHAR(50) NOT NULL,
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  type app_update_type NOT NULL DEFAULT 'feature',
  status app_update_status NOT NULL DEFAULT 'draft',
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL
);

-- Trigger to update updated_at
CREATE TRIGGER app_updates_updated_at
  BEFORE UPDATE ON app_updates
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Indexes
CREATE INDEX idx_app_updates_status_published_at ON app_updates(status, published_at DESC);
CREATE INDEX idx_app_updates_version ON app_updates(version);
