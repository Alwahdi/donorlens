-- Allow sending campaigns to individual contacts (not just segments)
ALTER TABLE email_campaigns
  ADD COLUMN IF NOT EXISTS contact_ids JSONB DEFAULT NULL;

COMMENT ON COLUMN email_campaigns.contact_ids IS 'Optional array of contact UUIDs for direct-send campaigns (alternative to segment_id)';
