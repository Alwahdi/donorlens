-- Add status column to webhook_deliveries for dead letter queue tracking
ALTER TABLE webhook_deliveries
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending'
  CHECK (status IN ('pending', 'delivered', 'failed', 'dead'));

-- Backfill existing rows
UPDATE webhook_deliveries SET status = 'delivered' WHERE delivered_at IS NOT NULL;
UPDATE webhook_deliveries SET status = 'dead' WHERE delivered_at IS NULL AND attempts >= 5 AND next_retry_at IS NULL;
UPDATE webhook_deliveries SET status = 'failed' WHERE delivered_at IS NULL AND attempts > 0 AND status = 'pending';

-- Index for retry worker queries
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_pending_retries
  ON webhook_deliveries (next_retry_at)
  WHERE delivered_at IS NULL AND attempts < 5;

-- Index for dead letter queue queries
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_dead
  ON webhook_deliveries (webhook_endpoint_id, created_at)
  WHERE status = 'dead';
