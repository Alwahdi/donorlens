-- Fix webhook_deliveries: code uses 'attempts' but column is 'attempt_count'.
-- Rename to match the code, and add missing columns if needed.

DO $$
BEGIN
  -- Rename attempt_count → attempts if the old column exists
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'webhook_deliveries' AND column_name = 'attempt_count'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'webhook_deliveries' AND column_name = 'attempts'
  ) THEN
    ALTER TABLE webhook_deliveries RENAME COLUMN attempt_count TO attempts;
  END IF;

  -- Add next_retry_at if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'webhook_deliveries' AND column_name = 'next_retry_at'
  ) THEN
    ALTER TABLE webhook_deliveries ADD COLUMN next_retry_at TIMESTAMPTZ;
  END IF;

  -- Add status if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'webhook_deliveries' AND column_name = 'status'
  ) THEN
    ALTER TABLE webhook_deliveries ADD COLUMN status TEXT NOT NULL DEFAULT 'pending';
  END IF;
END $$;

-- Recreate retry index with new column name
DROP INDEX IF EXISTS idx_webhook_deliveries_retry;
CREATE INDEX IF NOT EXISTS idx_webhook_deliveries_retry
  ON webhook_deliveries(next_retry_at)
  WHERE delivered_at IS NULL AND attempts < 5;
