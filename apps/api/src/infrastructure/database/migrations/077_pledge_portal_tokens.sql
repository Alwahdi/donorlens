-- Add portal token columns to pledges table
ALTER TABLE pledges
  ADD COLUMN portal_token_hash VARCHAR(128) UNIQUE,
  ADD COLUMN portal_token_expires_at TIMESTAMPTZ;

CREATE INDEX idx_pledges_portal_token_hash ON pledges (portal_token_hash) WHERE portal_token_hash IS NOT NULL;
