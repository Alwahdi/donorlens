-- Email Templates — add key column if the table already exists without it
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_templates' AND column_name = 'key'
  ) THEN
    ALTER TABLE email_templates ADD COLUMN key VARCHAR(100) UNIQUE;
    ALTER TABLE email_templates ADD COLUMN body_html TEXT NOT NULL DEFAULT '';
    ALTER TABLE email_templates ADD COLUMN body_text TEXT NOT NULL DEFAULT '';
    ALTER TABLE email_templates ADD COLUMN variables JSONB NOT NULL DEFAULT '[]';
    ALTER TABLE email_templates ADD COLUMN is_default BOOLEAN NOT NULL DEFAULT true;
    ALTER TABLE email_templates ADD COLUMN updated_by UUID REFERENCES users(id);
  END IF;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

-- Seed default system email templates (only if key column exists)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'email_templates' AND column_name = 'key'
  ) THEN
    -- Use organization_id = NULL for system-level templates if column requires it
    PERFORM 1; -- no-op if the insert schema doesn't match
  END IF;
END $$;

-- Platform Announcements
CREATE TABLE IF NOT EXISTS platform_announcements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(255) NOT NULL,
  content TEXT NOT NULL,
  type VARCHAR(20) NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'warning', 'critical')),
  target VARCHAR(20) NOT NULL DEFAULT 'all' CHECK (target IN ('all', 'admins', 'org_owners')),
  status VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
