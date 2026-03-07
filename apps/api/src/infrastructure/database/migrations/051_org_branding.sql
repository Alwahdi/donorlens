-- Add branding column to organizations
ALTER TABLE organizations ADD COLUMN IF NOT EXISTS branding JSONB DEFAULT '{}';

-- Also add branding_overrides to campaigns and events for per-entity overrides
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS branding_overrides JSONB DEFAULT NULL;
ALTER TABLE events ADD COLUMN IF NOT EXISTS branding_overrides JSONB DEFAULT NULL;
