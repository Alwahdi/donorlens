CREATE TABLE IF NOT EXISTS early_access_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(320) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT early_access_requests_email_unique UNIQUE (email)
);

CREATE INDEX idx_early_access_requests_created_at ON early_access_requests (created_at DESC);
