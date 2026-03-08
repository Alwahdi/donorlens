-- Campaign Templates
-- Adds is_template flag and template_name to support reusable campaign templates.
-- Templates are excluded from normal campaign listings.

ALTER TABLE campaigns
  ADD COLUMN IF NOT EXISTS is_template BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS template_name VARCHAR(255);

CREATE INDEX IF NOT EXISTS idx_campaigns_is_template
  ON campaigns (organization_id, is_template)
  WHERE deleted_at IS NULL AND is_template = TRUE;
