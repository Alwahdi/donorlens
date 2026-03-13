-- Fix campaign slug unique constraint to exclude soft-deleted records.
-- This allows reuse of slugs from deleted campaigns.

ALTER TABLE campaigns DROP CONSTRAINT IF EXISTS campaigns_org_slug_unique;

CREATE UNIQUE INDEX IF NOT EXISTS campaigns_org_slug_unique
  ON campaigns (organization_id, slug)
  WHERE deleted_at IS NULL;
