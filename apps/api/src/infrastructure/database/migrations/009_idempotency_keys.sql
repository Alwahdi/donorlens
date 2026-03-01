-- Idempotency Keys
-- Prevent duplicate processing of requests (critical for payments/donations)

CREATE TABLE IF NOT EXISTS idempotency_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key VARCHAR(255) NOT NULL, -- Client-provided unique key
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,

  -- Request details
  request_method VARCHAR(10) NOT NULL, -- POST, PUT, PATCH
  request_path TEXT NOT NULL,
  request_body JSONB, -- Store request body for comparison

  -- Response details
  status_code INTEGER NOT NULL,
  response_body JSONB, -- Cached response

  -- Metadata
  request_id VARCHAR(100), -- Correlation ID
  processed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),

  -- TTL: 24 hours (requests older than this are ignored)
  expires_at TIMESTAMP WITH TIME ZONE DEFAULT (NOW() + INTERVAL '24 hours')
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS idx_idempotency_keys_key
  ON idempotency_keys(idempotency_key, organization_id);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_expires
  ON idempotency_keys(expires_at);

CREATE INDEX IF NOT EXISTS idx_idempotency_keys_org_created
  ON idempotency_keys(organization_id, created_at DESC);

-- Auto-cleanup old keys (older than 7 days)
CREATE INDEX IF NOT EXISTS idx_idempotency_keys_cleanup
  ON idempotency_keys(created_at);

-- Comments
COMMENT ON TABLE idempotency_keys IS 'Idempotency keys for preventing duplicate request processing';
COMMENT ON COLUMN idempotency_keys.idempotency_key IS 'Client-provided unique key (UUID recommended)';
COMMENT ON COLUMN idempotency_keys.expires_at IS 'Keys expire after 24 hours';
COMMENT ON COLUMN idempotency_keys.response_body IS 'Cached response returned for duplicate requests';
